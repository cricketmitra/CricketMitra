/**
 * CricketMitra – Centralized event-driven notification engine.
 *
 * Design rules:
 * - Persist events/jobs in Supabase (`notification_events`, `notification_jobs`,
 *   `notification_delivery_logs`) with unique idempotency keys.
 * - Never send email for per-ball events.
 * - Respect preferences, quiet hours, digest deferral and per-user rate limits.
 * - Only mark delivery as `sent` after a real provider response confirms success.
 * - Queue WhatsApp jobs only when a WhatsApp provider is actually configured.
 */

import { buildCricketMitraEmailHtml, renderEmailTemplate, EmailTemplateId } from './emailTemplate';
import { adminHeaders, getSupabaseAdminConfig, SupabaseAdminConfig } from './apiAuth';
import { getSiteUrl } from './siteConfig';

export type NotificationEventType =
  | 'tournament_published'
  | 'tournament_updated'
  | 'registration_opened'
  | 'registration_closed'
  | 'registration_received'
  | 'registration_approved'
  | 'registration_rejected'
  | 'fixture_announced'
  | 'match_scheduled'
  | 'match_rescheduled'
  | 'match_reminder'
  | 'match_started'
  | 'innings_break'
  | 'match_completed'
  | 'result_published'
  | 'tournament_completed'
  | 'scorer_assigned'
  | 'captain_assigned'
  | 'organizer_approved'
  | 'organizer_rejected'
  | 'payment_received'
  | 'payment_approved'
  | 'payment_rejected'
  | 'tournament_alert'
  | 'announcement'
  | 'security_alert'
  | 'ball_event'
  | 'delivery'
  | string;

export interface NotificationPreferenceSnapshot {
  emailNotifications: boolean;
  whatsappNotifications: boolean;
  notifyMatchReminders: boolean;
  notifyResults: boolean;
  notifyTournamentNews: boolean;
  quietHoursStart?: number | null;
  quietHoursEnd?: number | null;
  digestEnabled?: boolean;
  timezone?: string;
}

export interface NotificationRecipient {
  userId: string;
  phone?: string;
  email?: string;
  preferences: NotificationPreferenceSnapshot;
}

export interface AppNotificationPayload {
  eventType: NotificationEventType;
  tournamentId?: string;
  tournamentName?: string;
  matchId?: string;
  title: string;
  messageHi: string;
  messageEn: string;
  /** Stable caller-provided identity for idempotent reprocessing. */
  idempotencyKey?: string;
  templateId?: EmailTemplateId;
  templateData?: Record<string, string | number | boolean | undefined | null>;
  metadata?: Record<string, unknown>;
  recipients: NotificationRecipient[];
}

export interface QueuedJob {
  id: string;
  channel: 'email' | 'whatsapp';
  recipient: string;
  status: 'queued' | 'pending' | 'retrying' | 'sent' | 'failed';
  idempotencyKey: string;
  scheduledFor?: string;
  payload: {
    title: string;
    message: string;
  };
}

export const MAX_EMAILS_PER_USER_PER_HOUR = 5;
export const MAX_WHATSAPP_PER_USER_PER_HOUR = 2;
export const MAX_PROVIDER_RETRIES = 3;

const PER_BALL_RE = /(^|_)(ball|delivery|over)(_event)?($|_)/i;

export function isPerBallNoiseEvent(eventType: unknown): boolean {
  return PER_BALL_RE.test(String(eventType || ''));
}

export function isEmailPreferenceSatisfied(
  eventType: NotificationEventType,
  prefs: NotificationPreferenceSnapshot
): boolean {
  if (!prefs.emailNotifications) {
    // Account/security notices are transactional and still delivered to the
    // account's verified email unless the address itself is missing.
    return ['security_alert', 'password_reset', 'email_verification'].includes(eventType);
  }
  if (isPerBallNoiseEvent(eventType)) return false;
  if (['match_reminder', 'match_started', 'match_scheduled', 'match_rescheduled'].includes(eventType)) {
    return prefs.notifyMatchReminders !== false;
  }
  if (['match_completed', 'result_published', 'tournament_completed'].includes(eventType)) {
    return prefs.notifyResults !== false;
  }
  if (
    [
      'tournament_published',
      'tournament_updated',
      'registration_opened',
      'registration_closed',
      'registration_received',
      'registration_approved',
      'registration_rejected',
      'organizer_approved',
      'organizer_rejected',
      'announcement',
      'tournament_alert',
    ].includes(eventType)
  ) {
    return prefs.notifyTournamentNews !== false;
  }
  return true;
}

function hourInTimezone(date: Date, timeZone?: string): number {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      hourCycle: 'h23',
      timeZone: timeZone && timeZone.length < 64 ? timeZone : 'Asia/Kolkata',
    });
    const part = formatter.formatToParts(date).find((p) => p.type === 'hour');
    const parsed = Number(part?.value);
    return Number.isFinite(parsed) ? parsed % 24 : date.getUTCHours();
  } catch {
    return date.getUTCHours();
  }
}

export function isWithinQuietHours(
  date: Date,
  quietStart?: number | null,
  quietEnd?: number | null,
  timezone?: string
): boolean {
  if (
    quietStart === null ||
    quietStart === undefined ||
    quietEnd === null ||
    quietEnd === undefined ||
    !Number.isInteger(quietStart) ||
    !Number.isInteger(quietEnd) ||
    quietStart < 0 ||
    quietStart > 23 ||
    quietEnd < 0 ||
    quietEnd > 23 ||
    quietStart === quietEnd
  ) {
    return false;
  }
  const hour = hourInTimezone(date, timezone);
  if (quietStart < quietEnd) return hour >= quietStart && hour < quietEnd;
  return hour >= quietStart || hour < quietEnd;
}

export function nextAllowedTime(
  date: Date,
  quietStart?: number | null,
  quietEnd?: number | null,
  timezone?: string
): Date {
  if (!isWithinQuietHours(date, quietStart, quietEnd, timezone)) return date;
  const probe = new Date(date.getTime());
  // Step in quarter-hour increments up to 24h; exact local DST transitions are
  // handled safely because we re-check the timezone-local hour each step.
  for (let i = 0; i < 96; i += 1) {
    probe.setUTCMinutes(probe.getUTCMinutes() + 15);
    if (!isWithinQuietHours(probe, quietStart, quietEnd, timezone)) return probe;
  }
  return new Date(date.getTime() + 24 * 60 * 60 * 1000);
}

export function buildJobIdempotencyKey(params: {
  eventType: string;
  scopeId: string;
  userId: string;
  channel: string;
  occurrenceKey?: string;
}): string {
  const occurrence = String(params.occurrenceKey || '').trim() || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  return [
    params.channel,
    params.eventType,
    params.scopeId || 'global',
    params.userId || 'anonymous',
    occurrence,
  ]
    .join(':')
    .replace(/[^a-zA-Z0-9:_-]/g, '_')
    .slice(0, 220);
}

interface PersistedJobRow {
  id: string;
  event_id: string;
  recipient_user_id?: string | null;
  recipient_email?: string | null;
  recipient_phone?: string | null;
  channel: 'email' | 'whatsapp';
  status: string;
  idempotency_key: string;
  scheduled_for?: string | null;
  retry_count?: number | null;
}

function supabaseHeaders(cfg: SupabaseAdminConfig, extra: Record<string, string> = {}) {
  return adminHeaders(cfg, { 'Content-Type': 'application/json', ...extra });
}

async function countRecentJobs(
  cfg: SupabaseAdminConfig,
  userId: string,
  channel: 'email' | 'whatsapp',
  now: Date
): Promise<number | null> {
  const since = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/notification_jobs?recipient_user_id=eq.${encodeURIComponent(
        userId
      )}&channel=eq.${channel}&created_at=gte.${encodeURIComponent(since)}&select=id`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) ? rows.length : null;
  } catch {
    return null;
  }
}

async function ensureEventRow(
  cfg: SupabaseAdminConfig,
  payload: AppNotificationPayload,
  eventKey: string
): Promise<string | null> {
  try {
    const res = await fetch(`${cfg.url}/rest/v1/notification_events?on_conflict=idempotency_key`, {
      method: 'POST',
      headers: supabaseHeaders(cfg, { Prefer: 'resolution=ignore-duplicates,return=representation' }),
      body: JSON.stringify([
        {
          tournament_id: payload.tournamentId || null,
          match_id: payload.matchId || null,
          event_type: String(payload.eventType || 'announcement').slice(0, 80),
          title: String(payload.title || 'CricketMitra Update').slice(0, 200),
          message_hi: String(payload.messageHi || payload.messageEn || '').slice(0, 5000),
          message_en: String(payload.messageEn || payload.messageHi || '').slice(0, 5000),
          metadata: {
            ...(payload.metadata || {}),
            templateId: payload.templateId || null,
            templateData: payload.templateData || null,
            scope: payload.matchId || payload.tournamentId || 'global',
          },
          idempotency_key: eventKey,
        },
      ]),
    });
    if (!res.ok) {
      console.error('[NotificationEngine] event insert failed', res.status);
      return null;
    }
    const inserted = await res.json();
    if (Array.isArray(inserted) && inserted[0]?.id) return String(inserted[0].id);

    const lookup = await fetch(
      `${cfg.url}/rest/v1/notification_events?idempotency_key=eq.${encodeURIComponent(eventKey)}&select=id&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    if (!lookup.ok) return null;
    const rows = await lookup.json();
    return Array.isArray(rows) && rows[0]?.id ? String(rows[0].id) : null;
  } catch (err) {
    console.error('[NotificationEngine] event insert error', err instanceof Error ? err.message : 'unknown');
    return null;
  }
}

async function insertJobRow(
  cfg: SupabaseAdminConfig,
  job: {
    eventId: string;
    recipientUserId: string;
    recipientEmail?: string;
    recipientPhone?: string;
    channel: 'email' | 'whatsapp';
    status: 'queued' | 'pending' | 'retrying';
    idempotencyKey: string;
    scheduledFor?: string;
  }
): Promise<PersistedJobRow | null> {
  try {
    const res = await fetch(`${cfg.url}/rest/v1/notification_jobs?on_conflict=idempotency_key`, {
      method: 'POST',
      headers: supabaseHeaders(cfg, { Prefer: 'resolution=ignore-duplicates,return=representation' }),
      body: JSON.stringify([
        {
          event_id: job.eventId,
          recipient_user_id: job.recipientUserId,
          recipient_email: job.recipientEmail || null,
          recipient_phone: job.recipientPhone || null,
          channel: job.channel,
          status: job.status,
          retry_count: 0,
          idempotency_key: job.idempotencyKey,
          scheduled_for: job.scheduledFor || null,
        },
      ]),
    });
    if (!res.ok) {
      console.error('[NotificationEngine] job insert failed', res.status);
      return null;
    }
    const rows = await res.json();
    return Array.isArray(rows) && rows[0]?.id ? (rows[0] as PersistedJobRow) : null;
  } catch (err) {
    console.error('[NotificationEngine] job insert error', err instanceof Error ? err.message : 'unknown');
    return null;
  }
}

export class NotificationEngine {
  private static instance: NotificationEngine;
  private fallbackQueue: QueuedJob[] = [];

  private constructor() {}

  public static getInstance(): NotificationEngine {
    if (!NotificationEngine.instance) {
      NotificationEngine.instance = new NotificationEngine();
    }
    return NotificationEngine.instance;
  }

  /**
   * Persist an event and queue per-recipient jobs. Jobs are never reported as
   * delivered here; delivery happens in the provider processor.
   */
  public async dispatchEvent(payload: AppNotificationPayload): Promise<{
    queuedCount: number;
    skippedCount: number;
    eventId?: string;
    jobs: QueuedJob[];
    error?: string;
  }> {
    const generatedJobs: QueuedJob[] = [];
    let skippedCount = 0;
    let queuedCount = 0;

    if (isPerBallNoiseEvent(payload.eventType)) {
      return {
        queuedCount: 0,
        skippedCount: payload.recipients.length,
        jobs: [],
        error: 'Per-ball notifications are disabled by policy',
      };
    }

    const scopeId = payload.matchId || payload.tournamentId || 'global';
    const eventKeySource =
      payload.idempotencyKey || `${payload.eventType}:${scopeId}:${payload.title || ''}`;
    const eventKey = eventKeySource
      .replace(/[^a-zA-Z0-9:_.-]/g, '_')
      .slice(0, 200);

    const cfg = getSupabaseAdminConfig();
    if (!cfg) {
      // No database: retain only in-memory queued placeholders. They are not
      // sent and no delivery success is ever fabricated.
      const now = new Date();
      for (const recipient of payload.recipients) {
        if (!isEmailPreferenceSatisfied(payload.eventType, recipient.preferences) || !recipient.email) {
          skippedCount += 1;
          continue;
        }
        const key = buildJobIdempotencyKey({
          eventType: payload.eventType,
          scopeId,
          userId: recipient.userId,
          channel: 'email',
          occurrenceKey: payload.idempotencyKey,
        });
        if (this.fallbackQueue.some((j) => j.idempotencyKey === key)) {
          skippedCount += 1;
          continue;
        }
        const scheduledFor = nextAllowedTime(
          now,
          recipient.preferences.quietHoursStart,
          recipient.preferences.quietHoursEnd,
          recipient.preferences.timezone
        );
        const job: QueuedJob = {
          id: `queued-${key}`,
          channel: 'email',
          recipient: recipient.email,
          status: 'queued',
          idempotencyKey: key,
          scheduledFor: scheduledFor.toISOString(),
          payload: { title: payload.title, message: payload.messageEn },
        };
        this.fallbackQueue.push(job);
        generatedJobs.push(job);
        queuedCount += 1;
      }
      if (this.fallbackQueue.length > 500) this.fallbackQueue = this.fallbackQueue.slice(-200);
      return {
        queuedCount,
        skippedCount,
        jobs: generatedJobs,
        error: 'Notification persistence unavailable; jobs were not scheduled.',
      };
    }

    const eventId = await ensureEventRow(cfg, payload, eventKey);
    if (!eventId) {
      return {
        queuedCount: 0,
        skippedCount: payload.recipients.length,
        jobs: [],
        error: 'Could not persist notification event',
      };
    }

    const now = new Date();
    for (const recipient of payload.recipients) {
      if (!recipient.userId) {
        skippedCount += 1;
        continue;
      }

      const emailAllowed =
        Boolean(recipient.email) && isEmailPreferenceSatisfied(payload.eventType, recipient.preferences);
      if (emailAllowed && recipient.email) {
        const recent = await countRecentJobs(cfg, recipient.userId, 'email', now);
        if (recent === null || recent >= MAX_EMAILS_PER_USER_PER_HOUR) {
          skippedCount += 1;
        } else {
          const key = buildJobIdempotencyKey({
            eventType: payload.eventType,
            scopeId,
            userId: recipient.userId,
            channel: 'email',
            occurrenceKey: payload.idempotencyKey,
          });
          let scheduled = now;
          if (isWithinQuietHours(
            now,
            recipient.preferences.quietHoursStart,
            recipient.preferences.quietHoursEnd,
            recipient.preferences.timezone
          )) {
            scheduled = nextAllowedTime(
              now,
              recipient.preferences.quietHoursStart,
              recipient.preferences.quietHoursEnd,
              recipient.preferences.timezone
            );
          } else if (recipient.preferences.digestEnabled) {
            // Defer non-urgent notifications into the next digest window instead
            // of sending immediate individual emails.
            const isUrgent = ['security_alert', 'password_reset', 'email_verification'].includes(payload.eventType);
            if (!isUrgent) {
              scheduled = new Date(now.getTime() + 60 * 60 * 1000);
            }
          }
          const row = await insertJobRow(cfg, {
            eventId,
            recipientUserId: recipient.userId,
            recipientEmail: recipient.email,
            channel: 'email',
            status: 'queued',
            idempotencyKey: key,
            scheduledFor: scheduled.toISOString(),
          });
          if (row) {
            const job: QueuedJob = {
              id: String(row.id),
              channel: 'email',
              recipient: recipient.email,
              status: 'queued',
              idempotencyKey: key,
              scheduledFor: scheduled.toISOString(),
              payload: { title: payload.title, message: payload.messageEn },
            };
            generatedJobs.push(job);
            queuedCount += 1;
          } else {
            skippedCount += 1;
          }
        }
      } else {
        skippedCount += 1;
      }

      // WhatsApp: only queue if provider is configured AND recipient consented.
      const whatsappConfigured = Boolean(process.env.WHATSAPP_WEBHOOK_URL && process.env.WHATSAPP_WEBHOOK_SECRET);
      if (recipient.preferences.whatsappNotifications && recipient.phone && whatsappConfigured) {
        const recent = await countRecentJobs(cfg, recipient.userId, 'whatsapp', now);
        if (recent === null || recent >= MAX_WHATSAPP_PER_USER_PER_HOUR) {
          skippedCount += 1;
        } else {
          const key = buildJobIdempotencyKey({
            eventType: payload.eventType,
            scopeId,
            userId: recipient.userId,
            channel: 'whatsapp',
            occurrenceKey: payload.idempotencyKey,
          });
          const row = await insertJobRow(cfg, {
            eventId,
            recipientUserId: recipient.userId,
            recipientPhone: recipient.phone,
            channel: 'whatsapp',
            status: 'pending',
            idempotencyKey: key,
          });
          if (row) {
            const job: QueuedJob = {
              id: String(row.id),
              channel: 'whatsapp',
              recipient: recipient.phone,
              status: 'pending',
              idempotencyKey: key,
              payload: { title: payload.title, message: payload.messageHi },
            };
            generatedJobs.push(job);
            queuedCount += 1;
          } else {
            skippedCount += 1;
          }
        }
      } else if (recipient.preferences.whatsappNotifications && recipient.phone && !whatsappConfigured) {
        skippedCount += 1;
      }
    }

    return { queuedCount, skippedCount, eventId, jobs: generatedJobs };
  }

  public getQueue(): QueuedJob[] {
    return [...this.fallbackQueue];
  }
}

export const OFFICIAL_SENDER_EMAIL = (process.env.FROM_EMAIL || 'cricketmitraofficial@gmail.com').trim();

async function logEmailDeliveryToSupabase(params: {
  recipientEmail: string;
  subject: string;
  status: 'sent' | 'failed';
  providerMessageId?: string;
}) {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) return;
  try {
    const res = await fetch(`${cfg.url}/rest/v1/email_message_logs`, {
      method: 'POST',
      headers: supabaseHeaders(cfg, { Prefer: 'return=minimal' }),
      body: JSON.stringify({
        recipient_email: params.recipientEmail,
        subject: params.subject.slice(0, 200),
        status: params.status,
        provider_message_id: params.providerMessageId || null,
      }),
    });
    if (!res.ok) console.error('[NotificationEngine] email log write failed', res.status);
  } catch (err: unknown) {
    console.error('[NotificationEngine] email log write failed:', err instanceof Error ? err.message : 'unknown');
  }
}

async function logJobDelivery(
  cfg: SupabaseAdminConfig,
  jobId: string,
  channel: 'email' | 'whatsapp',
  status: 'sent' | 'failed',
  providerResponse: Record<string, unknown>
) {
  try {
    await fetch(`${cfg.url}/rest/v1/notification_delivery_logs`, {
      method: 'POST',
      headers: supabaseHeaders(cfg, { Prefer: 'return=minimal' }),
      body: JSON.stringify({
        job_id: jobId,
        channel,
        status,
        provider_response: JSON.stringify(providerResponse).slice(0, 2000),
      }),
    });
  } catch (err) {
    console.error('[NotificationEngine] delivery log failed', err instanceof Error ? err.message : 'unknown');
  }
}

export interface SendEmailParams {
  to: string;
  subject: string;
  title: string;
  message: string;
  matchUrl?: string;
  templateId?: EmailTemplateId;
  templateData?: Record<string, string | number | boolean | undefined | null>;
  plainText?: string;
}

/**
 * Dispatch an email via the configured Google Apps Script Webhook.
 * A successful status is returned only when the provider explicitly confirms
 * success; configuration failures are reported as failed, never as sent.
 */
export async function sendEmailViaGoogleAppsScript(
  params: SendEmailParams
): Promise<{ success: boolean; error?: string; remainingDailyQuota?: number; messageId?: string }> {
  const to = String(params.to || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || to.length > 254) {
    return { success: false, error: 'A valid recipient email is required.' };
  }

  let subject = String(params.subject || 'CricketMitra Official Update').replace(/[\r\n]+/g, ' ').trim().slice(0, 180);
  let title = String(params.title || 'CricketMitra Official Update').replace(/[\r\n]+/g, ' ').trim().slice(0, 180);
  let message = String(params.message || 'You have an official CricketMitra update.').slice(0, 5000);
  let htmlBody: string;
  let plainText: string;
  let targetUrl = params.matchUrl && /^https?:\/\//i.test(params.matchUrl.trim())
    ? params.matchUrl.trim()
    : getSiteUrl();

  try {
    if (params.templateId) {
      const rendered = renderEmailTemplate(params.templateId, params.templateData || {}, targetUrl);
      subject = rendered.subject;
      title = rendered.title;
      htmlBody = rendered.html;
      plainText = rendered.text;
      targetUrl = rendered.actionUrl;
    } else {
      htmlBody = buildCricketMitraEmailHtml({
        title,
        message,
        actionUrl: targetUrl,
        actionLabel: targetUrl.includes('/login')
          ? 'Sign In to CricketMitra'
          : targetUrl.includes('/dashboard')
          ? 'Open Dashboard'
          : 'Open CricketMitra',
      });
      plainText =
        params.plainText ||
        [
          'CRICKETMITRA OFFICIAL',
          title,
          '',
          message,
          '',
          `Open CricketMitra: ${targetUrl}`,
        ].join('\n');
    }
  } catch (renderErr) {
    const error = renderErr instanceof Error ? renderErr.message : 'Email template rendering failed';
    await logEmailDeliveryToSupabase({
      recipientEmail: to,
      subject,
      status: 'failed',
      providerMessageId: 'template_error',
    });
    return { success: false, error };
  }

  const webhookUrl = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL;
  const webhookSecret = process.env.GOOGLE_APPS_SCRIPT_SECRET;
  if (!webhookUrl || webhookUrl.includes('YOUR_DEPLOYED_SCRIPT_ID') || !webhookSecret) {
    await logEmailDeliveryToSupabase({
      recipientEmail: to,
      subject,
      status: 'failed',
      providerMessageId: 'unconfigured_webhook',
    });
    return { success: false, error: 'Email delivery is not configured on the server.' };
  }

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: webhookSecret,
        to,
        subject,
        title,
        message,
        htmlBody,
        plainText,
        matchUrl: targetUrl,
      }),
    });
    if (!res.ok) {
      await logEmailDeliveryToSupabase({
        recipientEmail: to,
        subject,
        status: 'failed',
        providerMessageId: `http_${res.status}`,
      });
      return { success: false, error: `Webhook HTTP ${res.status}` };
    }
    const result = await res.json().catch(() => ({}));
    const ok = result?.status === 'success';
    const providerMessageId = ok
      ? String(result.messageId || result.providerMessageId || `gas_quota_${result.remainingDailyQuota ?? 'ok'}`)
      : 'provider_error';
    await logEmailDeliveryToSupabase({
      recipientEmail: to,
      subject,
      status: ok ? 'sent' : 'failed',
      providerMessageId,
    });
    return {
      success: ok,
      error: ok ? undefined : 'Email provider rejected the request.',
      remainingDailyQuota:
        typeof result?.remainingDailyQuota === 'number' ? result.remainingDailyQuota : undefined,
      messageId: ok ? providerMessageId : undefined,
    };
  } catch (err: unknown) {
    console.error('[NotificationEngine] Google Apps Script webhook error:', err instanceof Error ? err.message : 'unknown');
    await logEmailDeliveryToSupabase({
      recipientEmail: to,
      subject,
      status: 'failed',
      providerMessageId: 'network_error',
    });
    return { success: false, error: 'Email delivery failed.' };
  }
}

/**
 * Process due queued/pending/retrying jobs using the real provider.
 * Failed jobs are retried up to MAX_PROVIDER_RETRIES with status `retrying`,
 * then marked `failed`. No status is promoted to sent without provider success.
 */
export async function processQueuedNotifications(limit = 25): Promise<{
  processed: number;
  sent: number;
  retrying: number;
  failed: number;
  skipped: number;
  error?: string;
}> {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) {
    return { processed: 0, sent: 0, retrying: 0, failed: 0, skipped: 0, error: 'Database not configured' };
  }
  const nowIso = new Date().toISOString();
  const res = await fetch(
    `${cfg.url}/rest/v1/notification_jobs?status=in.(queued,pending,retrying)&or=(scheduled_for.is.null,scheduled_for.lte.${encodeURIComponent(
      nowIso
    )})&order=created_at.asc&limit=${Math.min(Math.max(1, limit), 100)}`,
    { headers: adminHeaders(cfg), cache: 'no-store' }
  );
  if (!res.ok) {
    return { processed: 0, sent: 0, retrying: 0, failed: 0, skipped: 0, error: 'Could not load due notification jobs' };
  }
  const jobs = (await res.json()) as PersistedJobRow[];
  let processed = 0;
  let sent = 0;
  let retrying = 0;
  let failed = 0;
  let skipped = 0;

  for (const job of Array.isArray(jobs) ? jobs : []) {
    if (!job?.id || job.channel !== 'email' || !job.recipient_email) {
      skipped += 1;
      continue;
    }
    processed += 1;
    // Lock the job before provider call so concurrent cron runs cannot double-send.
    const lock = await fetch(
      `${cfg.url}/rest/v1/notification_jobs?id=eq.${encodeURIComponent(job.id)}&status=in.(queued,pending,retrying)`,
      {
        method: 'PATCH',
        headers: supabaseHeaders(cfg, { Prefer: 'return=representation' }),
        body: JSON.stringify({ status: 'processing', updated_at: new Date().toISOString() }),
      }
    );
    if (!lock.ok) {
      processed -= 1;
      skipped += 1;
      continue;
    }
    const lockedRows = await lock.json();
    if (!Array.isArray(lockedRows) || lockedRows.length === 0) {
      processed -= 1;
      skipped += 1;
      continue;
    }

    const eventRes = await fetch(
      `${cfg.url}/rest/v1/notification_events?id=eq.${encodeURIComponent(job.event_id)}&select=*&limit=1`,
      { headers: adminHeaders(cfg), cache: 'no-store' }
    );
    const eventRows = eventRes.ok ? await eventRes.json() : [];
    const event = Array.isArray(eventRows) ? eventRows[0] : null;
    if (!event) {
      await fetch(`${cfg.url}/rest/v1/notification_jobs?id=eq.${encodeURIComponent(job.id)}`, {
        method: 'PATCH',
        headers: supabaseHeaders(cfg, { Prefer: 'return=minimal' }),
        body: JSON.stringify({
          status: 'failed',
          error_message: 'Notification event missing',
          updated_at: new Date().toISOString(),
        }),
      });
      await logJobDelivery(cfg, job.id, 'email', 'failed', { reason: 'event_missing' });
      failed += 1;
      continue;
    }

    const metadata = event.metadata && typeof event.metadata === 'object' ? event.metadata : {};
    const templateId =
      typeof metadata.templateId === 'string' && metadata.templateId
        ? (metadata.templateId as EmailTemplateId)
        : undefined;
    const templateData =
      metadata.templateData && typeof metadata.templateData === 'object' ? metadata.templateData : {};
    const result = await sendEmailViaGoogleAppsScript({
      to: job.recipient_email,
      subject: String(event.title || 'CricketMitra Update'),
      title: String(event.title || 'CricketMitra Update'),
      message: String(event.message_en || ''),
      matchUrl: getSiteUrl(),
      templateId,
      templateData,
    });

    const retryCount = Number(job.retry_count || 0);
    if (result.success) {
      await fetch(`${cfg.url}/rest/v1/notification_jobs?id=eq.${encodeURIComponent(job.id)}`, {
        method: 'PATCH',
        headers: supabaseHeaders(cfg, { Prefer: 'return=minimal' }),
        body: JSON.stringify({
          status: 'sent',
          sent_at: new Date().toISOString(),
          provider_message_id: result.messageId || null,
          error_message: null,
          updated_at: new Date().toISOString(),
        }),
      });
      await logJobDelivery(cfg, job.id, 'email', 'sent', {
        providerMessageId: result.messageId || null,
        remainingDailyQuota: result.remainingDailyQuota,
      });
      sent += 1;
    } else if (retryCount + 1 < MAX_PROVIDER_RETRIES) {
      await fetch(`${cfg.url}/rest/v1/notification_jobs?id=eq.${encodeURIComponent(job.id)}`, {
        method: 'PATCH',
        headers: supabaseHeaders(cfg, { Prefer: 'return=minimal' }),
        body: JSON.stringify({
          status: 'retrying',
          retry_count: retryCount + 1,
          error_message: String(result.error || 'Provider failed').slice(0, 500),
          scheduled_for: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
          updated_at: new Date().toISOString(),
        }),
      });
      await logJobDelivery(cfg, job.id, 'email', 'failed', {
        error: result.error || 'provider_failed',
        attempt: retryCount + 1,
      });
      retrying += 1;
    } else {
      await fetch(`${cfg.url}/rest/v1/notification_jobs?id=eq.${encodeURIComponent(job.id)}`, {
        method: 'PATCH',
        headers: supabaseHeaders(cfg, { Prefer: 'return=minimal' }),
        body: JSON.stringify({
          status: 'failed',
          retry_count: retryCount + 1,
          error_message: String(result.error || 'Provider failed').slice(0, 500),
          updated_at: new Date().toISOString(),
        }),
      });
      await logJobDelivery(cfg, job.id, 'email', 'failed', {
        error: result.error || 'provider_failed',
        attempt: retryCount + 1,
      });
      failed += 1;
    }
  }

  return { processed, sent, retrying, failed, skipped };
}

export const notificationEngine = NotificationEngine.getInstance();
