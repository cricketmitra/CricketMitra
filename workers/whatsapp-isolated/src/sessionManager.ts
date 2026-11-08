/**
 * CricketMitra - Isolated WhatsApp Session Manager
 * Dedicated long-running worker module (Isolated from Vercel Serverless).
 * Handles Linked Devices session lifecycles, QR streaming, and credential revoking.
 */

import { OrganizerWhatsAppConnection } from '@cricketmitra/shared';

export interface ActiveSession {
  organizerId: string;
  phoneNumber: string;
  sessionId: string;
  status: 'connecting' | 'connected' | 'disconnected' | 'banned';
  lastPing: Date;
  dailyMessageCount: number;
}

export class WhatsAppSessionManager {
  private static instance: WhatsAppSessionManager;
  private activeSessions = new Map<string, ActiveSession>();
  private maxDailyMessagesPerOrganizer = 100;

  private constructor() {}

  public static getInstance(): WhatsAppSessionManager {
    if (!WhatsAppSessionManager.instance) {
      WhatsAppSessionManager.instance = new WhatsAppSessionManager();
    }
    return WhatsAppSessionManager.instance;
  }

  /**
   * Initializes a new Linked Device session for an organizer after risk acceptance.
   */
  public async initializeSession(
    organizerId: string,
    phoneNumber: string,
    riskAccepted: boolean
  ): Promise<{ sessionId: string; status: string }> {
    if (!riskAccepted) {
      throw new Error(
        'Policy Error: Organizer must explicitly accept WhatsApp risk disclosure before connecting.'
      );
    }

    const sessionId = `wa-sess-${organizerId}-${Date.now()}`;
    const session: ActiveSession = {
      organizerId,
      phoneNumber,
      sessionId,
      status: 'connecting',
      lastPing: new Date(),
      dailyMessageCount: 0,
    };

    this.activeSessions.set(organizerId, session);
    console.log(`[WhatsAppWorker] Initialized session for organizer ${organizerId}`);
    return { sessionId, status: 'connecting' };
  }

  /**
   * Checks message frequency limits to prevent spam and bans.
   */
  public canSendMessage(organizerId: string): boolean {
    const session = this.activeSessions.get(organizerId);
    if (!session || session.status !== 'connected') {
      return false;
    }
    return session.dailyMessageCount < this.maxDailyMessagesPerOrganizer;
  }

  /**
   * Disconnects and destroys active session credentials immediately.
   * Historical logs are preserved; credentials are wiped.
   */
  public async disconnectAndPurge(organizerId: string): Promise<void> {
    const session = this.activeSessions.get(organizerId);
    if (session) {
      session.status = 'disconnected';
      this.activeSessions.delete(organizerId);
      console.log(`[WhatsAppWorker] Purged session credentials for organizer ${organizerId}`);
    }
  }

  public getSession(organizerId: string): ActiveSession | undefined {
    return this.activeSessions.get(organizerId);
  }
}

export const sessionManager = WhatsAppSessionManager.getInstance();
