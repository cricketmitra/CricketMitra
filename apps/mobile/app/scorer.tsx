import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { offlineScoringDb } from '../lib/sqliteStore';
import { BallEventInput } from '@cricketmitra/shared';

export default function MobileScorerScreen() {
  const [runs, setRuns] = useState(118);
  const [wickets, setWickets] = useState(3);
  const [balls, setBalls] = useState(74); // 12.2 overs
  const [pendingSync, setPendingSync] = useState(0);
  const [extraType, setExtraType] = useState<'none' | 'wide' | 'no_ball'>('none');

  const recordBall = async (runsBat: number, isWicket = false) => {
    const isLegal = extraType === 'none';
    const eventId = `m-evt-${Date.now()}`;
    const newTotalRuns = runs + runsBat + (extraType !== 'none' ? 1 : 0);
    const newWickets = wickets + (isWicket ? 1 : 0);
    const newBalls = balls + (isLegal ? 1 : 0);

    setRuns(newTotalRuns);
    setWickets(newWickets);
    setBalls(newBalls);

    // Save to local SQLite store
    const event: BallEventInput = {
      id: eventId,
      match_id: 'm3333333-3333-3333-3333-333333333333',
      innings: 2,
      over_number: Math.floor(newBalls / 6),
      ball_number_in_over: (newBalls % 6) + 1,
      bowler_id: 'p5555555-5555-5555-5555-555555555555',
      striker_id: 'p1111111-1111-1111-1111-111111111111',
      non_striker_id: 'p3333333-3333-3333-3333-333333333333',
      runs_bat: runsBat,
      extra_type: extraType,
      extra_runs: extraType !== 'none' ? 1 : 0,
      is_wicket: isWicket,
      is_legal_delivery: isLegal,
      timestamp: new Date().toISOString(),
      idempotency_key: `idemp-${eventId}`,
    };

    await offlineScoringDb.saveEventLocally(event);
    setPendingSync((prev) => prev + 1);
    setExtraType('none');
  };

  const handleSyncNow = async () => {
    // In production, posts pending events to Supabase
    setPendingSync(0);
    Alert.alert('Sync Successful', 'All offline scoring events have been synced with the server.');
  };

  const oversFormatted = `${Math.floor(balls / 6)}.${balls % 6}`;

  return (
    <ScrollView style={styles.container}>
      {/* High Contrast Score Banner */}
      <View style={styles.scoreBanner}>
        <View style={styles.bannerHeader}>
          <Text style={styles.bannerTitle}>Sarotiya Super Kings (Chasing)</Text>
          <View style={styles.syncBadge}>
            <Text style={styles.syncText}>
              {pendingSync > 0 ? `⚡ ${pendingSync} Offline` : '✓ Synced'}
            </Text>
          </View>
        </View>

        <View style={styles.scoreRow}>
          <Text style={styles.bigScore}>{runs}/{wickets}</Text>
          <Text style={styles.oversText}>({oversFormatted} / 20 ov)</Text>
        </View>

        <View style={styles.equationRow}>
          <Text style={styles.equationText}>Target: 165 | Need {165 - runs} in {120 - balls} balls</Text>
        </View>
      </View>

      {/* Extras Selection Buttons */}
      <View style={styles.extrasSection}>
        <Text style={styles.sectionHeading}>Extras for this delivery:</Text>
        <View style={styles.extrasRow}>
          <TouchableOpacity
            onPress={() => setExtraType('none')}
            style={[styles.extraBtn, extraType === 'none' && styles.extraBtnActive]}
          >
            <Text style={[styles.extraBtnText, extraType === 'none' && styles.extraBtnTextActive]}>
              Legal Ball
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setExtraType('wide')}
            style={[styles.extraBtn, extraType === 'wide' && styles.extraBtnActive]}
          >
            <Text style={[styles.extraBtnText, extraType === 'wide' && styles.extraBtnTextActive]}>
              Wide (WD)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setExtraType('no_ball')}
            style={[styles.extraBtn, extraType === 'no_ball' && styles.extraBtnActive]}
          >
            <Text style={[styles.extraBtnText, extraType === 'no_ball' && styles.extraBtnTextActive]}>
              No Ball (NB)
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Scoring Buttons */}
      <View style={styles.scoringGrid}>
        <TouchableOpacity
          onPress={() => recordBall(0)}
          style={[styles.scoreBtn, styles.btnDot]}
        >
          <Text style={styles.scoreBtnLabel}>0</Text>
          <Text style={styles.scoreBtnSub}>Dot Ball</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => recordBall(1)}
          style={[styles.scoreBtn, styles.btnRun]}
        >
          <Text style={styles.scoreBtnLabel}>1</Text>
          <Text style={styles.scoreBtnSub}>Single</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => recordBall(2)}
          style={[styles.scoreBtn, styles.btnRun]}
        >
          <Text style={styles.scoreBtnLabel}>2</Text>
          <Text style={styles.scoreBtnSub}>Double</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => recordBall(3)}
          style={[styles.scoreBtn, styles.btnRun]}
        >
          <Text style={styles.scoreBtnLabel}>3</Text>
          <Text style={styles.scoreBtnSub}>Three</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => recordBall(4)}
          style={[styles.scoreBtn, styles.btnFour]}
        >
          <Text style={[styles.scoreBtnLabel, styles.textWhite]}>4</Text>
          <Text style={[styles.scoreBtnSub, styles.textWhite]}>FOUR</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => recordBall(6)}
          style={[styles.scoreBtn, styles.btnSix]}
        >
          <Text style={[styles.scoreBtnLabel, styles.textWhite]}>6</Text>
          <Text style={[styles.scoreBtnSub, styles.textWhite]}>SIX</Text>
        </TouchableOpacity>
      </View>

      {/* Wicket & Action Buttons */}
      <View style={styles.wicketRow}>
        <TouchableOpacity
          onPress={() => recordBall(0, true)}
          style={styles.wicketBtn}
        >
          <Text style={styles.wicketBtnText}>WICKET (OUT)</Text>
        </TouchableOpacity>
      </View>

      {/* Offline Sync Floating Bar */}
      {pendingSync > 0 && (
        <View style={styles.syncAlert}>
          <Text style={styles.syncAlertText}>
            {pendingSync} event(s) saved in local SQLite storage
          </Text>
          <TouchableOpacity onPress={handleSyncNow} style={styles.syncActionBtn}>
            <Text style={styles.syncActionBtnText}>Sync to Server</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7F5',
    padding: 16,
  },
  scoreBanner: {
    backgroundColor: '#102D24',
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
  },
  bannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#A7D4C3',
  },
  syncBadge: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  syncText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#F4B942',
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 12,
  },
  bigScore: {
    fontSize: 38,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  oversText: {
    fontSize: 16,
    color: '#A7D4C3',
    fontWeight: '600',
  },
  equationRow: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    paddingTop: 8,
  },
  equationText: {
    color: '#F4B942',
    fontSize: 12,
    fontWeight: 'bold',
  },
  extrasSection: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#64748B',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  extrasRow: {
    flexDirection: 'row',
    gap: 8,
  },
  extraBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  extraBtnActive: {
    backgroundColor: '#102D24',
  },
  extraBtnText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#475569',
  },
  extraBtnTextActive: {
    color: '#FFFFFF',
  },
  scoringGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  scoreBtn: {
    width: '31%',
    aspectRatio: 1.1,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  btnDot: {
    backgroundColor: '#F8FAFC',
  },
  btnRun: {
    backgroundColor: '#FFFFFF',
  },
  btnFour: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  btnSix: {
    backgroundColor: '#7C3AED',
    borderColor: '#6D28D9',
  },
  scoreBtnLabel: {
    fontSize: 24,
    fontWeight: '900',
    color: '#102D24',
  },
  scoreBtnSub: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#64748B',
    marginTop: 2,
  },
  textWhite: {
    color: '#FFFFFF',
  },
  wicketRow: {
    marginBottom: 16,
  },
  wicketBtn: {
    backgroundColor: '#DC2626',
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#DC2626',
    shadowOpacity: 0.3,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  wicketBtnText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 15,
    letterSpacing: 1,
  },
  syncAlert: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  syncAlertText: {
    fontSize: 11,
    color: '#92400E',
    fontWeight: '600',
    flex: 1,
  },
  syncActionBtn: {
    backgroundColor: '#102D24',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  syncActionBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
});
