/**
 * CricketMitra Mobile - Offline SQLite Store
 * Handles local event journaling, idempotent deduplication,
 * ordered delivery queue, and sync recovery for intermittent rural internet.
 */

import * as SQLite from 'expo-sqlite';
import { BallEventInput, MatchScoreSnapshot } from '@cricketmitra/shared';

export interface OfflineEventRecord {
  id: string;
  matchId: string;
  innings: number;
  overNumber: number;
  ballNumberInOver: number;
  eventJson: string;
  syncStatus: 'pending' | 'synced' | 'conflict';
  idempotencyKey: string;
  createdAt: string;
}

export class OfflineScoringDatabase {
  private static instance: OfflineScoringDatabase;
  private inMemoryEvents: OfflineEventRecord[] = [];
  private inMemorySnapshots: Record<string, MatchScoreSnapshot> = {};
  private inMemoryOfflineMatches: Array<{
    id: string;
    teamA: string;
    teamB: string;
    venue: string;
    overs: number;
    createdAt: string;
  }> = [];

  private db: SQLite.SQLiteDatabase | null = null;
  private initPromise: Promise<void> | null = null;

  private constructor() {}

  public static getInstance(): OfflineScoringDatabase {
    if (!OfflineScoringDatabase.instance) {
      OfflineScoringDatabase.instance = new OfflineScoringDatabase();
    }
    return OfflineScoringDatabase.instance;
  }

  /**
   * Initializes local SQLite schema (with in-memory fallback for headless runners).
   */
  public async initDatabase(): Promise<void> {
    if (this.db) return;
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      try {
        const db = await SQLite.openDatabaseAsync('cricketmitra_scoring.db');
        await db.execAsync(`
          CREATE TABLE IF NOT EXISTS offline_events (
            id TEXT PRIMARY KEY,
            match_id TEXT NOT NULL,
            innings INTEGER NOT NULL,
            over_number INTEGER NOT NULL,
            ball_number_in_over INTEGER NOT NULL,
            event_json TEXT NOT NULL,
            sync_status TEXT DEFAULT 'pending',
            idempotency_key TEXT UNIQUE NOT NULL,
            created_at TEXT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS offline_snapshots (
            match_id TEXT PRIMARY KEY,
            snapshot_json TEXT NOT NULL,
            updated_at TEXT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS offline_matches (
            id TEXT PRIMARY KEY,
            team_a TEXT NOT NULL,
            team_b TEXT NOT NULL,
            venue TEXT NOT NULL,
            overs INTEGER NOT NULL,
            created_at TEXT NOT NULL
          );
        `);
        const savedEvents = await db.getAllAsync<{
          id: string;
          match_id: string;
          innings: number;
          over_number: number;
          ball_number_in_over: number;
          event_json: string;
          sync_status: 'pending' | 'synced' | 'conflict';
          idempotency_key: string;
          created_at: string;
        }>('SELECT * FROM offline_events ORDER BY created_at ASC');
        this.inMemoryEvents = savedEvents.map((row) => ({
          id: row.id,
          matchId: row.match_id,
          innings: row.innings,
          overNumber: row.over_number,
          ballNumberInOver: row.ball_number_in_over,
          eventJson: row.event_json,
          syncStatus: row.sync_status,
          idempotencyKey: row.idempotency_key,
          createdAt: row.created_at,
        }));
        const savedSnapshots = await db.getAllAsync<{ match_id: string; snapshot_json: string }>(
          'SELECT match_id, snapshot_json FROM offline_snapshots'
        );
        for (const snap of savedSnapshots) {
          try {
            this.inMemorySnapshots[snap.match_id] = JSON.parse(snap.snapshot_json);
          } catch {}
        }
        this.db = db;
      } catch {
        // Fallback to in-memory arrays when SQLite is unavailable
      }
    })();
    return this.initPromise;
  }

  /**
   * Records ball delivery event locally. Prevents duplicates by checking idempotencyKey.
   */
  public async saveEventLocally(event: BallEventInput): Promise<boolean> {
    await this.initDatabase();
    const exists = this.inMemoryEvents.some(
      (e) => e.idempotencyKey === event.idempotency_key
    );
    if (exists) {
      return false; // Deduplicated
    }

    const record: OfflineEventRecord = {
      id: event.id,
      matchId: event.match_id,
      innings: event.innings,
      overNumber: event.over_number,
      ballNumberInOver: event.ball_number_in_over,
      eventJson: JSON.stringify(event),
      syncStatus: 'pending',
      idempotencyKey: event.idempotency_key,
      createdAt: event.timestamp,
    };

    this.inMemoryEvents.push(record);
    if (this.db) {
      await this.db.runAsync(
        `INSERT OR IGNORE INTO offline_events (id, match_id, innings, over_number, ball_number_in_over, event_json, sync_status, idempotency_key, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          record.id,
          record.matchId,
          record.innings,
          record.overNumber,
          record.ballNumberInOver,
          record.eventJson,
          record.syncStatus,
          record.idempotencyKey,
          record.createdAt,
        ]
      ).catch(() => {});
    }
    return true;
  }

  /**
   * Returns ordered list of pending events for a match.
   */
  public async getPendingEvents(matchId: string): Promise<BallEventInput[]> {
    return this.inMemoryEvents
      .filter((e) => e.matchId === matchId && e.syncStatus === 'pending')
      .sort(
        (a, b) =>
          a.innings - b.innings ||
          a.overNumber - b.overNumber ||
          a.ballNumberInOver - b.ballNumberInOver
      )
      .map((e) => JSON.parse(e.eventJson) as BallEventInput);
  }

  /**
   * Returns the count of pending offline events across all matches.
   */
  public async getAllPendingCount(): Promise<number> {
    return this.inMemoryEvents.filter((e) => e.syncStatus === 'pending').length;
  }

  /**
   * Reverts the last recorded event for undo capability.
   */
  public async undoLastEvent(matchId: string): Promise<BallEventInput | null> {
    const matchEvents = this.inMemoryEvents.filter((e) => e.matchId === matchId);
    if (matchEvents.length === 0) return null;

    const lastEventRecord = matchEvents[matchEvents.length - 1];
    this.inMemoryEvents = this.inMemoryEvents.filter((e) => e.id !== lastEventRecord.id);
    if (this.db) {
      await this.db.runAsync('DELETE FROM offline_events WHERE id = ?', [lastEventRecord.id]).catch(() => {});
    }
    return JSON.parse(lastEventRecord.eventJson) as BallEventInput;
  }

  /**
   * Marks events as successfully synced to central Supabase backend.
   */
  public async markSynced(eventIds: string[]): Promise<void> {
    await this.initDatabase();
    const idSet = new Set(eventIds);
    this.inMemoryEvents.forEach((e) => {
      if (idSet.has(e.id)) {
        e.syncStatus = 'synced';
      }
    });
    if (this.db && eventIds.length > 0) {
      const placeholders = eventIds.map(() => '?').join(',');
      await this.db
        .runAsync(`UPDATE offline_events SET sync_status = 'synced' WHERE id IN (${placeholders})`, eventIds)
        .catch(() => {});
    }
  }

  /**
   * Caches current score snapshot locally for immediate crash recovery.
   */
  public async saveSnapshot(matchId: string, snapshot: MatchScoreSnapshot): Promise<void> {
    this.inMemorySnapshots[matchId] = snapshot;
    if (this.db) {
      await this.db
        .runAsync(
          `INSERT OR REPLACE INTO offline_snapshots (match_id, snapshot_json, updated_at) VALUES (?, ?, ?)`,
          [matchId, JSON.stringify(snapshot), new Date().toISOString()]
        )
        .catch(() => {});
    }
  }

  public async getSnapshot(matchId: string): Promise<MatchScoreSnapshot | null> {
    return this.inMemorySnapshots[matchId] || null;
  }

  public async getPendingCount(matchId: string): Promise<number> {
    return this.inMemoryEvents.filter(
      (e) => e.matchId === matchId && e.syncStatus === 'pending'
    ).length;
  }

  public async flushSyncQueue(): Promise<number> {
    await this.initDatabase();
    const pending = this.inMemoryEvents.filter((e) => e.syncStatus === 'pending');
    if (pending.length === 0) return 0;
    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://lhecaldvnvlxaffjfcnh.supabase.co';
    const supabaseKey =
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxoZWNhbGR2bnZseGFmZmpmY25oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQyMTM2OTIsImV4cCI6MjEwOTc4OTY5Mn0.7HrLpORdFABucWnFnXY99VXDTkgO9jmxPAR9nmfZhZ4';
    try {
      const res = await fetch(`${supabaseUrl}/rest/v1/match_ball_events`, {
        method: 'POST',
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=ignore-duplicates',
        },
        body: JSON.stringify(pending.map((p) => JSON.parse(p.eventJson))),
      });
      if (res.ok) {
        await this.markSynced(pending.map((p) => p.id));
        return pending.length;
      }
    } catch {
      // Still offline; retry next interval
    }
    return 0;
  }

  public async clearAll(): Promise<void> {
    this.inMemoryEvents = [];
    this.inMemorySnapshots = {};
    this.inMemoryOfflineMatches = [];
    if (this.db) {
      await this.db.execAsync(
        'DELETE FROM offline_events; DELETE FROM offline_snapshots; DELETE FROM offline_matches;'
      ).catch(() => {});
    }
  }

  public async queueOfflineMatch(match: {
    teamA: string;
    teamB: string;
    venue: string;
    overs: number;
  }): Promise<string> {
    const id = `offline-match-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this.inMemoryOfflineMatches.push({
      id,
      ...match,
      createdAt: new Date().toISOString(),
    });
    return id;
  }

  public async getPendingMatches() {
    return [...this.inMemoryOfflineMatches];
  }
}

export const offlineScoringDb = OfflineScoringDatabase.getInstance();
