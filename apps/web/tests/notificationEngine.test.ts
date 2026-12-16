import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isPerBallNoiseEvent,
  isEmailPreferenceSatisfied,
  isWithinQuietHours,
  nextAllowedTime,
  buildJobIdempotencyKey,
  MAX_EMAILS_PER_USER_PER_HOUR,
  MAX_WHATSAPP_PER_USER_PER_HOUR,
  MAX_PROVIDER_RETRIES,
  type NotificationPreferenceSnapshot,
} from '../src/lib/notificationEngine';

const basePrefs: NotificationPreferenceSnapshot = {
  emailNotifications: true,
  whatsappNotifications: false,
  notifyMatchReminders: true,
  notifyResults: true,
  notifyTournamentNews: true,
  quietHoursStart: null,
  quietHoursEnd: null,
  digestEnabled: false,
  timezone: 'Asia/Kolkata',
};

describe('Notification engine low-noise policy helpers', () => {
  it('blocks every per-ball/delivery event from email notifications', () => {
    for (const type of ['ball_event', 'match_ball_event', 'delivery', 'over_event', 'over_completed', 'BALL_EVENT']) {
      assert.equal(isPerBallNoiseEvent(type), true, type);
    }
    for (const type of ['match_completed', 'result_published', 'tournament_published', 'match_reminder']) {
      assert.equal(isPerBallNoiseEvent(type), false, type);
    }
  });

  it('respects user email preferences with transactional security exceptions', () => {
    const optedOut = { ...basePrefs, emailNotifications: false };
    assert.equal(isEmailPreferenceSatisfied('match_completed', optedOut), false);
    assert.equal(isEmailPreferenceSatisfied('announcement', optedOut), false);
    assert.equal(isEmailPreferenceSatisfied('security_alert', optedOut), true);
    assert.equal(isEmailPreferenceSatisfied('password_reset', optedOut), true);
    assert.equal(isEmailPreferenceSatisfied('ball_event', basePrefs), false);
    assert.equal(isEmailPreferenceSatisfied('match_reminder', { ...basePrefs, notifyMatchReminders: false }), false);
    assert.equal(isEmailPreferenceSatisfied('result_published', { ...basePrefs, notifyResults: false }), false);
    assert.equal(isEmailPreferenceSatisfied('tournament_published', { ...basePrefs, notifyTournamentNews: false }), false);
    assert.equal(isEmailPreferenceSatisfied('payment_received', basePrefs), true);
  });

  it('detects quiet hours in the user timezone, including overnight ranges', () => {
    // 18:30 UTC = 00:00 IST
    const midnightIst = new Date('2026-01-01T18:30:00.000Z');
    assert.equal(isWithinQuietHours(midnightIst, 22, 7, 'Asia/Kolkata'), true);
    assert.equal(isWithinQuietHours(new Date('2026-01-01T06:30:00.000Z'), 22, 7, 'Asia/Kolkata'), false);
    assert.equal(isWithinQuietHours(new Date('2026-01-01T09:30:00.000Z'), 9, 17, 'Asia/Kolkata'), true);
    assert.equal(isWithinQuietHours(midnightIst, null, null, 'Asia/Kolkata'), false);
    assert.equal(isWithinQuietHours(midnightIst, 5, 5, 'Asia/Kolkata'), false);
  });

  it('defers queued notifications outside quiet hours without dropping them', () => {
    const midnightIst = new Date('2026-01-01T18:30:00.000Z');
    const deferred = nextAllowedTime(midnightIst, 22, 7, 'Asia/Kolkata');
    assert.ok(deferred.getTime() > midnightIst.getTime());
    assert.equal(isWithinQuietHours(deferred, 22, 7, 'Asia/Kolkata'), false);
    const daytime = new Date('2026-01-01T06:30:00.000Z');
    assert.equal(nextAllowedTime(daytime, 22, 7, 'Asia/Kolkata').getTime(), daytime.getTime());
  });

  it('builds stable, idempotent, sanitized job keys and enforces conservative rate limits', () => {
    const a = buildJobIdempotencyKey({
      eventType: 'match_completed', scopeId: 'match/1', userId: 'user 1', channel: 'email', occurrenceKey: 'evt-1',
    });
    const b = buildJobIdempotencyKey({
      eventType: 'match_completed', scopeId: 'match/1', userId: 'user 1', channel: 'email', occurrenceKey: 'evt-1',
    });
    assert.equal(a, b);
    assert.ok(!/[\s/]/.test(a));
    const c = buildJobIdempotencyKey({
      eventType: 'match_completed', scopeId: 'match/1', userId: 'user 1', channel: 'email', occurrenceKey: 'evt-2',
    });
    assert.notEqual(a, c);
    assert.ok(MAX_EMAILS_PER_USER_PER_HOUR <= 5);
    assert.ok(MAX_WHATSAPP_PER_USER_PER_HOUR <= 2);
    assert.equal(MAX_PROVIDER_RETRIES, 3);
  });
});
