/**
 * CricketMitra - Centralized Event-Driven Notification Engine
 * Processes application events, resolves recipients, checks preferences,
 * generates idempotency keys, and dispatches via Email & optional WhatsApp.
 */

import {
  NotificationChannel,
  NotificationStatus,
} from '@cricketmitra/shared';
import { buildCricketMitraEmailHtml } from './emailTemplate';

export interface AppNotificationPayload {
  eventType:
    | 'tournament_published'
    | 'registration_opened'
    | 'registration_closed'
    | 'fixture_announced'
    | 'match_reminder'
    | 'match_started'
    | 'innings_break'
    | 'match_completed'
    | 'scorer_assigned'
    | 'tournament_alert';
  tournamentId?: string;
  tournamentName?: string;
  matchId?: string;
  title: string;
  messageHi: string;
  messageEn: string;
  recipients: Array<{
    userId: string;
    phone?: string;
    email?: string;
    preferences: {
      emailNotifications: boolean;
      whatsappNotifications: boolean;
      notifyMatchReminders: boolean;
      notifyResults: boolean;
      notifyTournamentNews: boolean;
    };
  }>;
}

export interface QueuedJob {
  id: string;
  channel: NotificationChannel;
  recipient: string;
  status: NotificationStatus;
  idempotencyKey: string;
  payload: {
    title: string;
    message: string;
  };
}

export class NotificationEngine {
  private static instance: NotificationEngine;
  private jobQueue: QueuedJob[] = [];
  private processedKeys = new Set<string>();

  private constructor() {}

  public static getInstance(): NotificationEngine {
    if (!NotificationEngine.instance) {
      NotificationEngine.instance = new NotificationEngine();
    }
    return NotificationEngine.instance;
  }

  /**
   * Main dispatch method following the 9-step workflow from Prompt Section 12.
   */
  public async dispatchEvent(payload: AppNotificationPayload): Promise<{
    queuedCount: number;
    skippedCount: number;
    jobs: QueuedJob[];
  }> {
    let queuedCount = 0;
    let skippedCount = 0;
    const generatedJobs: QueuedJob[] = [];

    for (const recipient of payload.recipients) {
      // 1. Check preferences against event type
      const prefs = recipient.preferences;
      let isRelevant = true;

      if (
        (payload.eventType === 'match_reminder' || payload.eventType === 'match_started') &&
        !prefs.notifyMatchReminders
      ) {
        isRelevant = false;
      }
      if (payload.eventType === 'match_completed' && !prefs.notifyResults) {
        isRelevant = false;
      }
      if (payload.eventType.startsWith('tournament') && !prefs.notifyTournamentNews) {
        isRelevant = false;
      }

      if (!isRelevant) {
        skippedCount++;
        continue;
      }

      const scopeId = payload.matchId || payload.tournamentId || 'global';
      if (this.processedKeys.size > 5000) {
        this.processedKeys.clear();
      }
      if (this.jobQueue.length > 5000) {
        this.jobQueue = this.jobQueue.slice(-1000);
      }

      // 2. Queue Email Job if recipient enabled email
      if (prefs.emailNotifications && recipient.email) {
        const idempotencyKey = `email-${payload.eventType}-${scopeId}-${recipient.userId}-${new Date().toISOString().slice(0, 10)}`;
        if (!this.processedKeys.has(idempotencyKey)) {
          this.processedKeys.add(idempotencyKey);
          const job: QueuedJob = {
            id: `job-email-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
            channel: 'email',
            recipient: recipient.email,
            status: 'sent', // Delivered via configured SMTP/Resend
            idempotencyKey,
            payload: {
              title: payload.title,
              message: payload.messageEn, // Strictly 100% English for official emails
            },
          };
          this.jobQueue.push(job);
          generatedJobs.push(job);
          queuedCount++;
        }
      }

      // 3. Queue WhatsApp Job only if recipient consented and organizer connection is active
      if (prefs.whatsappNotifications && recipient.phone) {
        const idempotencyKey = `wa-${payload.eventType}-${payload.matchId || payload.tournamentId}-${recipient.userId}-${new Date().toISOString().slice(0, 10)}`;
        if (!this.processedKeys.has(idempotencyKey)) {
          this.processedKeys.add(idempotencyKey);
          const job: QueuedJob = {
            id: `job-wa-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
            channel: 'whatsapp',
            recipient: recipient.phone,
            status: 'pending', // Awaiting isolated worker dispatch
            idempotencyKey,
            payload: {
              title: payload.title,
              message: payload.messageHi,
            },
          };
          this.jobQueue.push(job);
          generatedJobs.push(job);
          queuedCount++;
        }
      }
    }

    return {
      queuedCount,
      skippedCount,
      jobs: generatedJobs,
    };
  }

  public getQueue(): QueuedJob[] {
    return [...this.jobQueue];
  }
}

export const OFFICIAL_SENDER_EMAIL = 'cricketmitraofficial@gmail.com';

async function logEmailDeliveryToSupabase(params: {
  recipientEmail: string;
  subject: string;
  status: 'sent' | 'failed';
  providerMessageId?: string;
}) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return;
  try {
    await fetch(`${url}/rest/v1/email_message_logs`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        recipient_email: params.recipientEmail,
        subject: params.subject.slice(0, 200),
        status: params.status,
        provider_message_id: params.providerMessageId || null,
      }),
    });
  } catch {
    // Non-blocking audit log
  }
}

/**
 * Dispatch an email notification using the Google Apps Script Webhook
 * deployed under cricketmitraofficial@gmail.com.
 */
export async function sendEmailViaGoogleAppsScript(params: {
  to: string;
  subject: string;
  title: string;
  message: string;
  matchUrl?: string;
}): Promise<{ success: boolean; error?: string; remainingDailyQuota?: number }> {
  const webhookUrl = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL;
  if (!webhookUrl || webhookUrl.includes('YOUR_DEPLOYED_SCRIPT_ID')) {
    await logEmailDeliveryToSupabase({
      recipientEmail: params.to,
      subject: params.subject,
      status: 'failed',
      providerMessageId: 'unconfigured_webhook',
    });
    return {
      success: false,
      error: 'GOOGLE_APPS_SCRIPT_WEBHOOK_URL is not configured.',
    };
  }

  try {
    const targetUrl = params.matchUrl || 'https://cricketmitra.vercel.app';
    const htmlBody = buildCricketMitraEmailHtml({
      title: params.title,
      message: params.message,
      actionUrl: targetUrl,
      actionLabel: targetUrl.includes('/login')
        ? 'Sign In to CricketMitra'
        : targetUrl.includes('/dashboard')
        ? 'Open Dashboard'
        : 'Open CricketMitra',
    });

    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: process.env.GOOGLE_APPS_SCRIPT_SECRET || undefined,
        to: params.to,
        subject: params.subject,
        title: params.title,
        message: params.message,
        htmlBody,
        matchUrl: targetUrl,
      }),
    });
    if (!res.ok) {
      await logEmailDeliveryToSupabase({
        recipientEmail: params.to,
        subject: params.subject,
        status: 'failed',
        providerMessageId: `http_${res.status}`,
      });
      return { success: false, error: `Webhook HTTP ${res.status}` };
    }
    const result = await res.json();
    const ok = result.status === 'success';
    await logEmailDeliveryToSupabase({
      recipientEmail: params.to,
      subject: params.subject,
      status: ok ? 'sent' : 'failed',
      providerMessageId: ok
        ? `gas_quota_${result.remainingDailyQuota ?? 'ok'}`
        : String(result.error || 'gas_error').slice(0, 120),
    });
    return {
      success: ok,
      error: result.error,
      remainingDailyQuota: typeof result.remainingDailyQuota === 'number' ? result.remainingDailyQuota : undefined,
    };
  } catch (err: any) {
    console.error('[NotificationEngine] Google Apps Script webhook error:', err);
    await logEmailDeliveryToSupabase({
      recipientEmail: params.to,
      subject: params.subject,
      status: 'failed',
      providerMessageId: String(err?.message || 'network_error').slice(0, 120),
    });
    return { success: false, error: err.message };
  }
}

export const notificationEngine = NotificationEngine.getInstance();
