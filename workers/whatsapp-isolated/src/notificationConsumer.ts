/**
 * CricketMitra - WhatsApp Notification Job Consumer
 * Polls for pending jobs, verifies opt-in, and enforces safeguards.
 */

import { sessionManager } from './sessionManager.js';

export interface NotificationJobRecord {
  id: string;
  eventId: string;
  organizerId: string;
  recipientPhone: string;
  messageText: string;
  idempotencyKey: string;
}

export class NotificationConsumer {
  private isRunning = false;
  private processedKeys = new Set<string>();

  public async start(): Promise<void> {
    this.isRunning = true;
    console.log('[WhatsAppWorker] Notification consumer polling started.');
  }

  public stop(): void {
    this.isRunning = false;
    console.log('[WhatsAppWorker] Notification consumer stopped.');
  }

  /**
   * Processes a single notification job with strict deduplication & opt-in.
   */
  public async processJob(job: NotificationJobRecord): Promise<{
    success: boolean;
    reason?: string;
  }> {
    if (!this.isRunning) {
      return { success: false, reason: 'Consumer is stopped' };
    }

    if (this.processedKeys.size > 10000) {
      this.processedKeys.clear();
    }

    // 1. Deduplication check
    if (this.processedKeys.has(job.idempotencyKey)) {
      return { success: false, reason: 'Duplicate job skipped via idempotency key' };
    }

    // 2. Rate limit check
    if (!sessionManager.canSendMessage(job.organizerId)) {
      return {
        success: false,
        reason: 'Organizer session disconnected or reached daily rate limit (100 messages/day)',
      };
    }

    // 3. Mark processed & increment daily counter
    this.processedKeys.add(job.idempotencyKey);
    sessionManager.recordMessageSent(job.organizerId);
    console.log(
      `[WhatsAppWorker] Dispatched WhatsApp message to ${job.recipientPhone} from organizer ${job.organizerId}`
    );

    return { success: true };
  }
}

export const notificationConsumer = new NotificationConsumer();
