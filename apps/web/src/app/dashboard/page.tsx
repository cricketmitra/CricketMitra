'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Trophy,
  CheckCircle2,
  XCircle,
  Calendar,
  Users,
  Gavel,
  Wallet,
  User,
  Plus,
  Edit3,
  Trash2,
  Share2,
  Copy,
  RefreshCw,
  ArrowLeftRight,
  LogOut,
  Video,
  ShieldAlert,
} from 'lucide-react';
import {
  getCurrentSession,
  syncSessionFromDb,
  clearSession,
  saveSession,
  UserSession,
  ManagedAccount,
  fetchRemoteManagedAccounts,
  saveManagedAccount,
  deleteManagedAccount,
  resetPasswordAsync,
} from '../../lib/authService';
import {
  supabase,
  getTournaments,
  getAllMatches,
  deleteTournamentInDb,
  createFixturesInDb,
} from '../../lib/supabaseClient';
import { sendTeamStatusUpdateToCaptain } from '../../lib/emailAlerts';
import { showWebToast } from '../../lib/toastBus';
import TournamentEditModal from '../../components/TournamentEditModal';
import HostExpenseLedger from '../../components/HostExpenseLedger';
import AccountSettingsModal from '../../components/AccountSettingsModal';
import ImageUpload from '../../components/ImageUpload';
import RoleRestrictedNotice from '../../components/RoleRestrictedNotice';

type SectionKey =
  | 'overview'
  | 'tournaments'
  | 'approvals'
  | 'matches'
  | 'scorers'
  | 'rules'
  | 'ledger'
  | 'profile';

interface GroundRuleItem {
  id: string;
  en: string;
  hi: string;
  defaultOn: boolean;
}

const BILINGUAL_RULES: GroundRuleItem[] = [
  { id: 'defeated_reentry', en: 'Defeated Team Re-Entry Allowed? No (Strict Knockout — Eliminated teams cannot re-enter)', hi: 'हारने के बाद कोई भी टीम दोबारा रजिस्टर नहीं कर पाएगी।', defaultOn: true },
  { id: 'multi_team_player', en: 'Multi-Team Player Rule: Disallow (1 Player = 1 Team only in this tournament)', hi: 'एक खिलाड़ी इस टूर्नामेंट में केवल एक ही टीम से खेल सकता है।', defaultOn: true },
  { id: 'no_lbw', en: 'No LBW rule applicable for tennis/tape-ball matches.', hi: 'टेनिस/टेप-बॉल मैचों में LBW नियम लागू नहीं होगा।', defaultOn: true },
  { id: 'free_hit', en: 'Free hit applies on all front-foot and height no-balls.', hi: 'सभी फ्रंट-फुट और ऊंचाई नो-बॉल पर फ्री-हिट मिलेगा।', defaultOn: true },
  { id: 'max_overs_bowler', en: 'Maximum overs per bowler applies according to match length.', hi: 'मैच के कुल ओवर के अनुसार प्रति बॉलर अधिकतम ओवर लागू होंगे।', defaultOn: true },
  { id: 'umpire_final', en: 'Field umpire decision is final and binding on all squads.', hi: 'मैदान के अंपायर का निर्णय अंतिम और सभी टीमों के लिए मान्य होगा।', defaultOn: true },
  { id: 'report_30m', en: 'Both teams must report 30 minutes before official match time.', hi: 'दोनों टीमों को मैच समय से 30 मिनट पहले ग्राउंड पर रिपोर्ट करना होगा।', defaultOn: true },
  { id: 'super_over', en: 'Tied matches will be decided via a 1-over Super Over.', hi: 'टाई मैच का फैसला 1 ओवर के सुपर ओवर से किया जाएगा।', defaultOn: true },
  { id: 'walkover_forfeit', en: 'Abandoning a match midway or disputing decisions forfeits the match.', hi: 'बीच मैच से हटने या विवाद करने पर वॉकओवर और एंट्री फीस जब्त होगी।', defaultOn: true },
  { id: 'photo_id', en: 'Players must carry valid photo ID proof for ground verification.', hi: 'खिलाड़ियों को वेरिफिकेशन के लिए वैध फोटो आईडी साथ रखनी होगी।', defaultOn: true },
  { id: 'toss_15m', en: 'Coin toss will be conducted 15 minutes prior to start.', hi: 'टॉस मैच शुरू होने से 15 मिनट पहले किया जाएगा।', defaultOn: false },
  { id: 'last_man', en: 'Last-man batting is allowed if only one batter remains.', hi: 'एक बल्लेबाज शेष रहने पर लास्ट-मैन बैटिंग की अनुमति होगी।', defaultOn: false },
  { id: 'dew_towel', en: 'Wet ball towel wiping or replacement permitted after 5 overs.', hi: 'ओस/रात के मैचों में 5 ओवर बाद गीली गेंद पोंछने या बदलने की अनुमति होगी।', defaultOn: false },
  { id: 'non_striker_runout', en: 'Non-striker run-out (backing up too far) is legal as per ICC laws.', hi: 'क्रीज से बाहर निकलने पर नॉन-स्ट्राइकर रन-आउट (ICC नियम) मान्य है।', defaultOn: false },
];

const ADMIN_EMAIL = 'cricketmitraofficial@gmail.com';

export default function UnifiedDashboardPage() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [section, setSection] = useState<SectionKey>('tournaments');
  const [loading, setLoading] = useState(true);

  const [tournaments, setTournaments] = useState<any[]>([]);
  const [registrations, setRegistrations] = useState<any[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<ManagedAccount[]>([]);

  // Inline Host Tournament form
  const [showHostForm, setShowHostForm] = useState(false);
  const [tName, setTName] = useState('');
  const [tVenue, setTVenue] = useState('');
  const [tCity, setTCity] = useState('');
  const [tOvers, setTOvers] = useState('10');
  const [tBallType, setTBallType] = useState('green_tennis');
  const [tFormat, setTFormat] = useState('knockout');
  const [tEntryFee, setTEntryFee] = useState('');
  const [tPrizeFirst, setTPrizeFirst] = useState('');
  const [tPrizeSecond, setTPrizeSecond] = useState('');
  const [tTrophyDetails, setTTrophyDetails] = useState('');
  const [tTeamLimit, setTTeamLimit] = useState('16');
  const [tStartDate, setTStartDate] = useState('');
  const [tEndDate, setTEndDate] = useState('');
  const [tContact, setTContact] = useState('');
  const [tUpiId, setTUpiId] = useState('');
  const [tBannerUrl, setTBannerUrl] = useState('');
  const [tLogoUrl, setTLogoUrl] = useState('');
  const [tFilter, setTFilter] = useState<'all' | 'pending' | 'approved' | 'ongoing' | 'completed' | 'rejected'>('all');
  const [tSelectedRules, setTSelectedRules] = useState<string[]>(
    BILINGUAL_RULES.filter((r) => r.defaultOn).map((r) => r.id)
  );
  const [savingTournament, setSavingTournament] = useState(false);
  const [editingTournament, setEditingTournament] = useState<any | null>(null);

  // Approvals filter
  const [regFilter, setRegFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [regSearch, setRegSearch] = useState('');

  // Match Schedule form
  const [mTournamentId, setMTournamentId] = useState('');
  const [mTeamA, setMTeamA] = useState('');
  const [mTeamB, setMTeamB] = useState('');
  const [mVenue, setMVenue] = useState('');
  const [mOvers, setMOvers] = useState('10');
  const [mDate, setMDate] = useState('');
  const [mScorerId, setMScorerId] = useState('');
  const [mYoutubeUrl, setMYoutubeUrl] = useState('');
  const [savingMatch, setSavingMatch] = useState(false);

  // Scorer form
  const [sName, setSName] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sPassword, setSPassword] = useState('');
  const [sPhone, setSPhone] = useState('');
  const [sFixture, setSFixture] = useState('All Tournament Matches');
  const [savingScorer, setSavingScorer] = useState(false);

  // Rules management
  const [ruleTournamentId, setRuleTournamentId] = useState('');
  const [activeRuleIds, setActiveRuleIds] = useState<string[]>(
    BILINGUAL_RULES.filter((r) => r.defaultOn).map((r) => r.id)
  );
  const [savingRules, setSavingRules] = useState(false);

  // Profile modal
  const [showAccountModal, setShowAccountModal] = useState(false);

  const loadAll = useCallback(async (activeSession: UserSession | null) => {
    setLoading(true);
    try {
      const [tData, mData, accData, regRes] = await Promise.all([
        getTournaments({ includeDrafts: true }),
        getAllMatches(),
        fetchRemoteManagedAccounts(),
        supabase
          ? supabase
              .from('tournament_registrations')
              .select('*')
              .order('created_at', { ascending: false })
          : Promise.resolve({ data: [] }),
      ]);

      const isAdmin = activeSession?.role === 'admin';
      const myTournaments = isAdmin
        ? tData
        : tData.filter(
            (t: any) =>
              !t.organizer_id ||
              t.organizer_id === activeSession?.id ||
              (activeSession?.tournamentName &&
                t.name?.toLowerCase() === activeSession.tournamentName.toLowerCase())
          );

      setTournaments(myTournaments.length > 0 ? myTournaments : tData);
      setMatches(mData);
      setAccounts(accData);
      setRegistrations(Array.isArray(regRes.data) ? regRes.data : []);

      if (tData.length > 0 && !mTournamentId) setMTournamentId(tData[0].id);
      if (tData.length > 0 && !ruleTournamentId) setRuleTournamentId(tData[0].id);
    } catch (e: any) {
      showWebToast('error', 'Data load error', e?.message || 'Unable to fetch dashboard data');
    } finally {
      setLoading(false);
    }
  }, [mTournamentId, ruleTournamentId]);

  useEffect(() => {
    const s = getCurrentSession();
    setSession(s);
    setHydrated(true);
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const sec = sp.get('section') as SectionKey | null;
      if (sec && ['overview', 'tournaments', 'approvals', 'matches', 'scorers', 'rules', 'ledger', 'profile'].includes(sec)) {
        setSection(sec);
      }
      if (sp.get('host') === '1') {
        setSection('tournaments');
        setShowHostForm(true);
      }
    }
    if (s) {
      loadAll(s);
      syncSessionFromDb().then((fresh) => {
        if (fresh) setSession(fresh);
      });
    } else {
      setLoading(false);
    }
  }, [loadAll]);

  if (!hydrated) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <RefreshCw className="w-6 h-6 text-[#16A36A] animate-spin" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <ShieldAlert className="w-12 h-12 text-amber-500 mx-auto" />
        <h1 className="text-2xl font-black text-slate-900">Sign In Required</h1>
        <p className="text-sm text-slate-600">
          Organizer, Team Captain, ya Admin dashboard access karne ke liye apna account login karein.
        </p>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#16A36A] text-white font-bold text-sm"
        >
          Go to Login
        </Link>
      </div>
    );
  }

  if (session.role === 'scorer') {
    return (
      <RoleRestrictedNotice
        requiredRole="organizer"
        roleTitle="Organizer / Captain"
        currentSession={session}
      />
    );
  }

  const isOrganizerOrAdmin = session.role === 'organizer' || session.role === 'admin';
  const isDualOrganizerCaptain = (session.assignedMatch || '').toLowerCase().includes('dual');
  const scorers = accounts.filter(
    (a) =>
      a.role === 'scorer' &&
      (a.username || '').trim().toLowerCase() !== ADMIN_EMAIL
  );
  const pendingRegs = registrations.filter(
    (r) => r.status !== 'approved' && r.status !== 'rejected'
  );
  const approvedRegs = registrations.filter((r) => r.status === 'approved');

  const handleHostTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    const oversNum = Math.min(90, Math.max(1, Number(tOvers) || 10));
    if (!tName.trim() || !tVenue.trim()) {
      showWebToast('error', 'Missing details', 'Tournament name aur venue zaroori hai.');
      return;
    }
    setSavingTournament(true);
    try {
      const slug =
        tName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') +
        '-' +
        Date.now().toString(36).slice(-4);
      const selectedRuleTexts = BILINGUAL_RULES.filter((r) =>
        tSelectedRules.includes(r.id)
      ).map((r) => `${r.en} | ${r.hi}`);

      const numVal = (v: string) => {
        const c = v.replace(/[^\d.]/g, '');
        const n = Number(c);
        return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
      };
      const firstPrizeNum = numVal(tPrizeFirst);
      const secondPrizeNum = numVal(tPrizeSecond);
      const matchType = oversNum === 10 ? 'T10' : oversNum === 20 ? 'T20' : 'CUSTOM';

      const res = await fetch('/api/tournaments/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          payload: {
            name: tName.trim(),
            slug,
            venue_name: `${tVenue.trim()}${tCity.trim() ? `, ${tCity.trim()}` : ''}`,
            organizer_id: session.id,
            overs: oversNum,
            match_type: matchType,
            ball_type: tBallType === 'leather' ? 'leather_ball' : tBallType,
            format: tFormat,
            entry_fee: numVal(tEntryFee),
            prize_first: firstPrizeNum,
            prize_second: secondPrizeNum,
            prize_third: 0,
            prize_details: {
              first_prize: firstPrizeNum,
              second_prize: secondPrizeNum,
              winner_trophy: tTrophyDetails.trim() || '',
              trophy_details: tTrophyDetails.trim() || '',
              organizer_upi_id: tUpiId.trim(),
              organizer_login_id: session.loginId || '',
              approval_state: session.role === 'admin' ? 'approved' : 'pending_approval',
            },
            team_limit: Number(tTeamLimit) || 16,
            start_date: tStartDate || new Date().toISOString().split('T')[0],
            end_date: tEndDate || tStartDate || new Date().toISOString().split('T')[0],
            contact_number: tContact.trim() || session.phone || null,
            logo_url: tLogoUrl || tBannerUrl || null,
            banner_url: tBannerUrl || tLogoUrl || null,
            rules: selectedRuleTexts,
            status: session.role === 'admin' ? 'registration_open' : 'draft',
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || data?.error) {
        throw new Error(data?.error || 'Tournament create failed');
      }
      showWebToast(
        'success',
        'Tournament Created!',
        session.role === 'admin'
          ? 'Tournament live ho gaya hai.'
          : 'Super Admin approval ke liye submit ho gaya hai.'
      );
      setShowHostForm(false);
      setTName('');
      setTVenue('');
      setTCity('');
      setTEntryFee('');
      setTPrizeFirst('');
      setTPrizeSecond('');
      setTTrophyDetails('');
      setTUpiId('');
      setTBannerUrl('');
      setTLogoUrl('');
      await loadAll(session);
    } catch (err: any) {
      showWebToast('error', 'Failed', err?.message || 'Could not create tournament');
    } finally {
      setSavingTournament(false);
    }
  };

  const handleRegDecision = async (reg: any, status: 'approved' | 'rejected') => {
    if (!supabase) return;
    try {
      const { error } = await supabase
        .from('tournament_registrations')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', reg.id);
      if (error) throw error;
      if (reg.captain_email) {
        sendTeamStatusUpdateToCaptain(
          reg.captain_email,
          reg.team_name || 'Team',
          reg.tournament_name || 'Tournament',
          status
        ).catch(() => {});
      }
      showWebToast(
        'success',
        status === 'approved' ? 'Team Approved' : 'Team Rejected',
        `${reg.team_name || 'Team'} status updated.`
      );
      await loadAll(session);
    } catch (err: any) {
      showWebToast('error', 'Update failed', err?.message || 'Database error');
    }
  };

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mTournamentId || !mTeamA || !mTeamB || mTeamA === mTeamB) {
      showWebToast('error', 'Invalid selection', 'Do alag approved teams select karein.');
      return;
    }
    if (!supabase) return;
    setSavingMatch(true);
    try {
      const regA = tournamentApprovedTeams.find((r) => (r.team_id || r.id) === mTeamA);
      const regB = tournamentApprovedTeams.find((r) => (r.team_id || r.id) === mTeamB);
      const nameA = regA?.team_name || 'Team A';
      const nameB = regB?.team_name || 'Team B';
      const oversNum = Math.min(90, Math.max(1, Number(mOvers) || 10));
      const ids = await createFixturesInDb(mTournamentId, [
        {
          matchNumber: matches.length + 1,
          roundName: `${nameA} vs ${nameB}`,
          teamAName: nameA,
          teamBName: nameB,
          venue: mVenue.trim() || 'Main Ground',
          matchDate: mDate || new Date().toISOString(),
          overs: oversNum,
          ballType: 'green_tennis',
        },
      ]);
      const createdId = ids[0];
      if (!createdId) {
        throw new Error('Could not create match fixture in database.');
      }
      if (mYoutubeUrl.trim()) {
        await supabase
          .from('matches')
          .update({ youtube_stream_url: mYoutubeUrl.trim() })
          .eq('id', createdId);
      }
      showWebToast('success', 'Match Scheduled', 'Fixture live database me save ho gaya.');
      setMTeamA('');
      setMTeamB('');
      setMVenue('');
      setMYoutubeUrl('');
      await loadAll(session);
    } catch (err: any) {
      showWebToast('error', 'Match creation failed', err?.message || 'Error');
    } finally {
      setSavingMatch(false);
    }
  };

  const handleCreateScorer = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = sEmail.trim().toLowerCase();
    if (!sName.trim() || !email || sPassword.length < 6) {
      showWebToast('error', 'Validation error', 'Name, valid email aur min 6-char password dalein.');
      return;
    }
    const duplicate = accounts.find(
      (a) =>
        (a.username || '').toLowerCase() === email ||
        (sPhone.trim() && (a.phone || '').replace(/\D/g, '') === sPhone.replace(/\D/g, ''))
    );
    if (duplicate) {
      showWebToast(
        'error',
        'Already Registered',
        `Yeh email/phone pehle se ${duplicate.role} account me registered hai.`
      );
      return;
    }
    setSavingScorer(true);
    try {
      await saveManagedAccount({
        organizer_id: session.id,
        organizer_name: session.name,
        tournament_name: tournaments[0]?.name || session.tournamentName || 'CricketMitra',
        role: 'scorer',
        name: sName.trim(),
        username: email,
        password: sPassword,
        phone: sPhone.trim(),
        assigned_match: sFixture,
        status: 'active',
        created_at: new Date().toISOString(),
      });
      showWebToast('success', 'Scorer Created', `${sName.trim()} ko Ground Scorer assign kiya gaya.`);
      setSName('');
      setSEmail('');
      setSPassword('');
      setSPhone('');
      await loadAll(session);
    } catch (err: any) {
      showWebToast('error', 'Scorer creation failed', err?.message || 'Error');
    } finally {
      setSavingScorer(false);
    }
  };

  const handleSaveRules = async () => {
    if (!ruleTournamentId || !supabase) return;
    setSavingRules(true);
    try {
      const texts = BILINGUAL_RULES.filter((r) => activeRuleIds.includes(r.id)).map(
        (r) => `${r.en} | ${r.hi}`
      );
      const { error } = await supabase
        .from('tournaments')
        .update({ rules: texts, updated_at: new Date().toISOString() })
        .eq('id', ruleTournamentId);
      if (error) throw error;
      showWebToast('success', 'Rules Saved', `${texts.length} bilingual rules tournament me save ho gaye.`);
      await loadAll(session);
    } catch (err: any) {
      showWebToast('error', 'Save failed', err?.message || 'Error');
    } finally {
      setSavingRules(false);
    }
  };

  const hasDualRole = accounts.some(
    (a) =>
      (a.username || '').toLowerCase() === (session.loginId || '').toLowerCase() &&
      a.role !== session.role &&
      (a.role === 'organizer' || a.role === 'team_manager')
  );

  const handleSwitchDualRole = () => {
    const nextRole = session.role === 'organizer' ? 'team_manager' : 'organizer';
    const updated: UserSession = { ...session, role: nextRole };
    saveSession(updated);
    setSession(updated);
    showWebToast(
      'info',
      'Role Switched',
      `Ab aap ${nextRole === 'organizer' ? 'Organizer' : 'Team Captain'} view me hain.`
    );
  };

  const navItems: { key: SectionKey; label: string; icon: any; badge?: number; orgOnly?: boolean }[] = [
    { key: 'tournaments', label: 'Host Tournament', icon: Trophy, badge: tournaments.length },
    { key: 'profile', label: 'Account & App', icon: User },
  ];

  const visibleNav = navItems.filter((n) => !n.orgOnly || isOrganizerOrAdmin);

  const filteredRegs = registrations.filter((r) => {
    const st = (r.status || 'pending').toLowerCase();
    if (regFilter === 'pending' && (st === 'approved' || st === 'rejected')) return false;
    if (regFilter === 'approved' && st !== 'approved') return false;
    if (regFilter === 'rejected' && st !== 'rejected') return false;
    if (regSearch.trim()) {
      const q = regSearch.toLowerCase();
      return (
        (r.team_name || '').toLowerCase().includes(q) ||
        (r.captain_name || '').toLowerCase().includes(q) ||
        (r.utr_number || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const tournamentApprovedTeams = approvedRegs.filter(
    (r) => !mTournamentId || r.tournament_id === mTournamentId
  );

  return (
    <div className="min-h-screen bg-[#F4F7F5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Sidebar (Desktop) & Horizontal Pills (Mobile) */}
          <aside className="lg:w-64 shrink-0">
            <div className="bg-[#102D24] text-white rounded-3xl p-4 shadow-sm space-y-4">
              <div className="flex items-center gap-3 pb-3 border-b border-emerald-800/70">
                <div className="w-10 h-10 rounded-full bg-[#F4B942] text-[#102D24] font-black flex items-center justify-center shrink-0">
                  {(session.name || 'U')[0].toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold truncate">{session.name}</p>
                  <p className="text-[11px] text-emerald-300 font-semibold uppercase">
                    {session.role === 'team_manager' ? 'Team Captain' : session.role}
                  </p>
                </div>
              </div>

              <div className="flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
                {visibleNav.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setSection(item.key)}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors shrink-0 ${
                        active
                          ? 'bg-[#16A36A] text-white'
                          : 'text-emerald-100/80 hover:bg-emerald-800/50'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-black/25 text-[#F4B942] text-[10px] font-black">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="hidden lg:block pt-2 border-t border-emerald-800/70 space-y-2">
                {hasDualRole && (
                  <button
                    type="button"
                    onClick={handleSwitchDualRole}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#F4B942] text-[#102D24] text-xs font-extrabold"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>
                      Switch to {session.role === 'organizer' ? 'Captain' : 'Organizer'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    clearSession();
                    window.location.href = '/login';
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-red-500/15 text-red-200 hover:bg-red-500/25 text-xs font-bold"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </aside>

          {/* Main Content Area */}
          <main className="flex-1 min-w-0 space-y-6">
            <div className="bg-[#102D24] text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 border border-emerald-800">
              <div className="space-y-0.5">
                <p className="text-xs font-black text-[#F4B942] uppercase tracking-wider">
                  CricketMitra Android App
                </p>
                <p className="text-xs text-emerald-100">
                  Team approvals, Squad &amp; Player management, Match scheduling, Live scoring aur TV broadcast sirf Android App me available hain.
                </p>
              </div>
              <Link
                href="/download"
                className="px-4 py-2 rounded-xl bg-[#16A36A] hover:bg-emerald-600 text-white text-xs font-black shrink-0"
              >
                Download Android App
              </Link>
            </div>
            {loading && tournaments.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
                <RefreshCw className="w-6 h-6 text-[#16A36A] animate-spin mx-auto" />
                <p className="text-xs font-semibold text-slate-500 mt-2">
                  Live data load ho raha hai...
                </p>
              </div>
            ) : (
              <>
                {section === 'overview' && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h1 className="text-2xl font-black text-slate-900">
                          Dashboard Overview
                        </h1>
                        <p className="text-xs text-slate-500">
                          Web & Android App dono live database se sync hain.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {(isDualOrganizerCaptain || session.role === 'team_manager') && (
                          <Link
                            href="/dashboard/team"
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-[#102D24] text-xs font-extrabold"
                          >
                            <Users className="w-4 h-4" />
                            <span>My Team &amp; Squad (Captain)</span>
                          </Link>
                        )}
                        {isOrganizerOrAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setSection('tournaments');
                              setShowHostForm(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#16A36A] hover:bg-[#128254] text-white text-xs font-extrabold"
                          >
                            <Plus className="w-4 h-4" />
                            <span>Host Tournament</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {[
                        { label: 'Tournaments', value: tournaments.length, color: 'text-[#102D24]' },
                        { label: 'Pending Approvals', value: pendingRegs.length, color: 'text-amber-600' },
                        { label: 'Scheduled Matches', value: matches.length, color: 'text-sky-700' },
                        { label: 'Ground Scorers', value: scorers.length, color: 'text-[#16A36A]' },
                      ].map((kpi) => (
                        <div
                          key={kpi.label}
                          className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm"
                        >
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            {kpi.label}
                          </p>
                          <p className={`text-3xl font-black mt-1 ${kpi.color}`}>{kpi.value}</p>
                        </div>
                      ))}
                    </div>

                    {pendingRegs.length > 0 && isOrganizerOrAdmin && (
                      <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <h2 className="font-black text-slate-900 text-sm">
                            Pending Team Approvals ({pendingRegs.length})
                          </h2>
                          <button
                            type="button"
                            onClick={() => setSection('approvals')}
                            className="text-xs font-bold text-[#16A36A] hover:underline"
                          >
                            Manage All →
                          </button>
                        </div>
                        {pendingRegs.slice(0, 3).map((r) => (
                          <div
                            key={r.id}
                            className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-100"
                          >
                            <div>
                              <p className="text-sm font-bold text-slate-900">{r.team_name}</p>
                              <p className="text-xs text-slate-500">
                                Captain: {r.captain_name} • UTR: {r.utr_number || 'N/A'}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleRegDecision(r, 'approved')}
                                className="px-3 py-1.5 rounded-lg bg-[#16A36A] text-white text-xs font-bold"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRegDecision(r, 'rejected')}
                                className="px-3 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-bold border border-red-200"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {section === 'tournaments' && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h1 className="text-xl font-black text-slate-900">
                        Tournaments ({tournaments.length})
                      </h1>
                      {isOrganizerOrAdmin && (
                        <button
                          type="button"
                          onClick={() => setShowHostForm((v) => !v)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#16A36A] text-white text-xs font-extrabold"
                        >
                          <Plus className="w-4 h-4" />
                          <span>{showHostForm ? 'Close Form' : 'Host Tournament'}</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {([
                        { k: 'all', l: 'All' },
                        { k: 'pending', l: 'Pending Approval' },
                        { k: 'approved', l: 'Approved' },
                        { k: 'ongoing', l: 'Ongoing' },
                        { k: 'completed', l: 'Completed' },
                        { k: 'rejected', l: 'Rejected' },
                      ] as const).map((f) => (
                        <button
                          key={f.k}
                          type="button"
                          onClick={() => setTFilter(f.k)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                            tFilter === f.k
                              ? 'bg-[#102D24] text-[#F4B942]'
                              : 'bg-white border border-slate-200 text-slate-600'
                          }`}
                        >
                          {f.l}
                        </button>
                      ))}
                    </div>

                    {showHostForm && (
                      <form
                        onSubmit={handleHostTournament}
                        className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-sm"
                      >
                        <h2 className="font-black text-slate-900 text-base">
                          Host New Tournament
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <input
                            value={tName}
                            onChange={(e) => setTName(e.target.value)}
                            placeholder="Tournament Name *"
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                            required
                          />
                          <input
                            value={tVenue}
                            onChange={(e) => setTVenue(e.target.value)}
                            placeholder="Ground / Stadium Name *"
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                            required
                          />
                          <input
                            value={tCity}
                            onChange={(e) => setTCity(e.target.value)}
                            placeholder="City / Locality"
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                          />
                          <input
                            type="number"
                            min={1}
                            max={90}
                            value={tOvers}
                            onChange={(e) => setTOvers(e.target.value)}
                            placeholder="Overs per innings (1 - 90)"
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                          />
                          <select
                            value={tBallType}
                            onChange={(e) => setTBallType(e.target.value)}
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                          >
                            <option value="green_tennis">Heavy Green Tennis Ball</option>
                            <option value="red_tennis">Red Tennis / Tape Ball</option>
                            <option value="leather_ball">Leather Ball</option>
                          </select>
                          <select
                            value={tFormat}
                            onChange={(e) => setTFormat(e.target.value)}
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                          >
                            <option value="knockout">Knockout</option>
                            <option value="league">League + Knockout</option>
                            <option value="round_robin">Round Robin</option>
                          </select>
                          <input
                            type="number"
                            value={tEntryFee}
                            onChange={(e) => setTEntryFee(e.target.value)}
                            placeholder="Entry Fee ₹ (0 for Free)"
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                          />
                          <input
                            type="number"
                            value={tTeamLimit}
                            onChange={(e) => setTTeamLimit(e.target.value)}
                            placeholder="Max Teams (e.g. 16)"
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                          />
                          <input
                            value={tPrizeFirst}
                            onChange={(e) => setTPrizeFirst(e.target.value)}
                            placeholder="Winner Prize (e.g. ₹21,000 + Trophy)"
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                          />
                          <input
                            value={tPrizeSecond}
                            onChange={(e) => setTPrizeSecond(e.target.value)}
                            placeholder="Runner-Up (2nd) Prize"
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                          />
                          <input
                            value={tTrophyDetails}
                            onChange={(e) => setTTrophyDetails(e.target.value)}
                            placeholder="Trophy & Awards (e.g. Winner/Runner Trophy + MOS)"
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                          />
                          <input
                            value={tUpiId}
                            onChange={(e) => setTUpiId(e.target.value)}
                            placeholder="Organizer UPI ID (e.g. name@upi)"
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                          />
                          <input
                            type="date"
                            value={tStartDate}
                            onChange={(e) => setTStartDate(e.target.value)}
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                          />
                          <input
                            type="date"
                            value={tEndDate}
                            onChange={(e) => setTEndDate(e.target.value)}
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                          />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <ImageUpload
                            label="Tournament Cover Banner (16:9)"
                            aspectRatio="banner"
                            value={tBannerUrl}
                            onChange={(url) => setTBannerUrl(url)}
                            folder="tournaments"
                          />
                          <ImageUpload
                            label="Tournament Logo / Crest (1:1)"
                            aspectRatio="square"
                            value={tLogoUrl}
                            onChange={(url) => setTLogoUrl(url)}
                            folder="tournaments"
                          />
                        </div>

                        <div className="space-y-2">
                          <p className="text-xs font-extrabold text-slate-700">
                            Ground Rules ({tSelectedRules.length} selected)
                          </p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto p-2 rounded-xl bg-slate-50 border border-slate-200">
                            {BILINGUAL_RULES.map((rule) => {
                              const checked = tSelectedRules.includes(rule.id);
                              return (
                                <label
                                  key={rule.id}
                                  className="flex items-start gap-2 p-2 rounded-lg bg-white border border-slate-100 cursor-pointer text-xs"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setTSelectedRules((prev) =>
                                        checked
                                          ? prev.filter((id) => id !== rule.id)
                                          : [...prev, rule.id]
                                      )
                                    }
                                    className="mt-0.5 accent-[#16A36A]"
                                  />
                                  <span>
                                    <span className="font-semibold text-slate-800 block">
                                      {rule.en}
                                    </span>
                                    <span className="text-[11px] text-slate-500">
                                      {rule.hi}
                                    </span>
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={savingTournament}
                          className="px-6 py-2.5 rounded-xl bg-[#16A36A] hover:bg-[#128254] text-white text-sm font-extrabold disabled:opacity-60"
                        >
                          {savingTournament ? 'Saving...' : 'Submit Tournament'}
                        </button>
                      </form>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {tournaments
                        .filter((t) => {
                          const st = (t.status || '').toLowerCase();
                          const isPend = st === 'draft' || t.prize_details?.approval_state === 'pending_approval';
                          const isRej = st === 'cancelled' || t.prize_details?.approval_state === 'rejected';
                          if (tFilter === 'pending') return isPend && !isRej;
                          if (tFilter === 'approved') return ['registration_open', 'published'].includes(st);
                          if (tFilter === 'ongoing') return st === 'ongoing';
                          if (tFilter === 'completed') return st === 'completed';
                          if (tFilter === 'rejected') return isRej;
                          return true;
                        })
                        .map((t) => {
                          const hasImg = (u?: string) =>
                            Boolean(u && (u.startsWith('http') || u.startsWith('data:image')) && !u.includes('/favicon.svg'));
                          const stLabel =
                            t.status === 'draft'
                              ? 'Pending Approval'
                              : t.status === 'cancelled'
                              ? 'Rejected'
                              : (t.status || '').replace('_', ' ');
                          return (
                        <div
                          key={t.id}
                          className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm flex flex-col justify-between gap-3"
                        >
                          {hasImg(t.banner_url) && (
                            <div className="aspect-[16/9] w-full bg-[#091E16] border-b border-slate-100 overflow-hidden">
                              <img
                                src={t.banner_url}
                                alt={t.name}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-contain"
                              />
                            </div>
                          )}
                          <div className="p-5 pb-0 flex items-start gap-3">
                            {hasImg(t.logo_url) && (
                              <img src={t.logo_url} alt={`${t.name} logo`} className="w-11 h-11 rounded-xl object-cover border border-emerald-200 shrink-0" />
                            )}
                            <div className="space-y-1 flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <Link href={`/tournament/${t.slug}`} className="font-black text-slate-900 hover:text-[#16A36A] text-base truncate">
                                  {t.name}
                                </Link>
                                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#16A36A] text-[10px] font-extrabold uppercase shrink-0">
                                  {stLabel}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500">
                                {t.venue_name} • {t.overs || 10} Overs • Entry: ₹{t.entry_fee || 0}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 px-5 pb-5 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => setEditingTournament(t)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const url = `${window.location.origin}/tournament/${t.slug}`;
                                navigator.clipboard.writeText(url);
                                showWebToast('success', 'Link Copied', url);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-[#16A36A] text-xs font-bold"
                            >
                              <Share2 className="w-3.5 h-3.5" />
                              Share Link
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!confirm(`Delete "${t.name}"?`)) return;
                                await deleteTournamentInDb(t.id);
                                showWebToast('success', 'Deleted', t.name);
                                loadAll(session);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-bold ml-auto"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        </div>
                          );
                        })}
                    </div>
                  </div>
                )}

                {section === 'approvals' && isOrganizerOrAdmin && (
                  <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h1 className="text-xl font-black text-slate-900">
                        Team Registration & UTR Approvals
                      </h1>
                      <input
                        value={regSearch}
                        onChange={(e) => setRegSearch(e.target.value)}
                        placeholder="Search team, captain, UTR..."
                        className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs w-full sm:w-64"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {(['all', 'pending', 'approved', 'rejected'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setRegFilter(f)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize ${
                            regFilter === f
                              ? 'bg-[#102D24] text-[#F4B942]'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>

                    {filteredRegs.length === 0 ? (
                      <p className="text-sm text-slate-500 py-8 text-center">
                        Koi registration record nahi mila.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {filteredRegs.map((r) => (
                          <div
                            key={r.id}
                            className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200 bg-slate-50"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {r.logo_url && (r.logo_url.startsWith('http') || r.logo_url.startsWith('data:image')) ? (
                                <img src={r.logo_url} alt={r.team_name} className="w-10 h-10 rounded-xl object-cover border border-emerald-200 bg-white shrink-0" />
                              ) : (
                                <div className="w-10 h-10 rounded-xl bg-[#102D24] text-[#F4B942] font-black text-xs flex items-center justify-center shrink-0">
                                  {(r.team_name || 'TM').slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div className="space-y-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="font-black text-slate-900 text-sm truncate">
                                    {r.team_name}
                                  </p>
                                  <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-extrabold uppercase">
                                    {r.status || 'pending'}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600">
                                  Captain: {r.captain_name} ({r.captain_phone || 'N/A'}) • UTR:{' '}
                                  <span className="font-mono font-bold">
                                    {r.utr_number || 'N/A'}
                                  </span>{' '}
                                  • Paid: ₹{r.amount_paid || 0}
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <a
                                href={`https://wa.me/${
                                  (r.captain_phone || '').replace(/\D/g, '').length === 10
                                    ? '91' + (r.captain_phone || '').replace(/\D/g, '')
                                    : (r.captain_phone || '').replace(/\D/g, '')
                                }?text=${encodeURIComponent(
                                  `🏏 *CricketMitra Team Update*\n\n*Team:* ${r.team_name}\n*Captain:* ${r.captain_name || 'Captain'}\n*Status:* ${(r.status || 'pending').toUpperCase()}\n*Paid:* ₹${r.amount_paid || 0}\n*UTR:* ${r.utr_number || 'Pay on Ground'}\n\nPortal: ${typeof window !== 'undefined' ? window.location.origin : 'https://cricketmitra.vercel.app'}/tournaments`
                                )}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-[#16A36A] border border-emerald-200 text-xs font-bold"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                WhatsApp Captain
                              </a>
                              {r.status !== 'approved' && (
                                <button
                                  type="button"
                                  onClick={() => handleRegDecision(r, 'approved')}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#16A36A] text-white text-xs font-bold"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Approve
                                </button>
                              )}
                              {r.status !== 'rejected' && (
                                <button
                                  type="button"
                                  onClick={() => handleRegDecision(r, 'rejected')}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 text-red-600 border border-red-200 text-xs font-bold"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  Reject
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {section === 'matches' && isOrganizerOrAdmin && (
                  <div className="space-y-5">
                    <form
                      onSubmit={handleCreateMatch}
                      className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4"
                    >
                      <h1 className="text-lg font-black text-slate-900">
                        Schedule Match (Approved Teams Only)
                      </h1>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <select
                          value={mTournamentId}
                          onChange={(e) => setMTournamentId(e.target.value)}
                          className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                        >
                          {tournaments.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={mTeamA}
                          onChange={(e) => setMTeamA(e.target.value)}
                          className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                        >
                          <option value="">Select Team A *</option>
                          {tournamentApprovedTeams.map((r) => (
                            <option key={r.id} value={r.team_id || r.id}>
                              {r.team_name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={mTeamB}
                          onChange={(e) => setMTeamB(e.target.value)}
                          className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                        >
                          <option value="">Select Team B *</option>
                          {tournamentApprovedTeams.map((r) => (
                            <option key={r.id} value={r.team_id || r.id}>
                              {r.team_name}
                            </option>
                          ))}
                        </select>
                        <input
                          value={mVenue}
                          onChange={(e) => setMVenue(e.target.value)}
                          placeholder="Ground / Pitch"
                          className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                        />
                        <input
                          type="number"
                          min={1}
                          max={90}
                          value={mOvers}
                          onChange={(e) => setMOvers(e.target.value)}
                          placeholder="Overs"
                          className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                        />
                        <input
                          type="datetime-local"
                          value={mDate}
                          onChange={(e) => setMDate(e.target.value)}
                          className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs"
                        />
                        <select
                          value={mScorerId}
                          onChange={(e) => setMScorerId(e.target.value)}
                          className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                        >
                          <option value="">Assign Scorer (Optional)</option>
                          {scorers.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.username})
                            </option>
                          ))}
                        </select>
                        <input
                          value={mYoutubeUrl}
                          onChange={(e) => setMYoutubeUrl(e.target.value)}
                          placeholder="YouTube Live Stream URL (Optional)"
                          className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs md:col-span-2"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={savingMatch}
                        className="px-5 py-2.5 rounded-xl bg-[#16A36A] text-white text-xs font-extrabold"
                      >
                        {savingMatch ? 'Scheduling...' : 'Create Match Fixture'}
                      </button>
                    </form>

                    <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                      <h2 className="font-black text-slate-900 text-sm">
                        Scheduled & Live Matches ({matches.length})
                      </h2>
                      {matches.map((m) => (
                        <div
                          key={m.id}
                          className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-100"
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-900">
                              {m.team_a?.name || 'Team A'} vs {m.team_b?.name || 'Team B'}
                            </p>
                            <p className="text-xs text-slate-500">
                              {m.venue} • {m.overs || 10} Overs • Status: {m.status}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {m.youtube_stream_url && (
                              <a
                                href={m.youtube_stream_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-red-600 text-xs font-bold"
                              >
                                <Video className="w-3.5 h-3.5" />
                                Live
                              </a>
                            )}
                            <Link
                              href={`/match/${m.id}`}
                              className="px-3 py-1.5 rounded-lg bg-[#102D24] text-[#F4B942] text-xs font-bold"
                            >
                              Match Center
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {section === 'scorers' && isOrganizerOrAdmin && (
                  <div className="space-y-5">
                    <form
                      onSubmit={handleCreateScorer}
                      className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4"
                    >
                      <h1 className="text-lg font-black text-slate-900">
                        Create Ground Scorer
                      </h1>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <input
                          value={sName}
                          onChange={(e) => setSName(e.target.value)}
                          placeholder="Scorer Full Name *"
                          className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                          required
                        />
                        <input
                          type="email"
                          value={sEmail}
                          onChange={(e) => setSEmail(e.target.value)}
                          placeholder="Scorer Email ID *"
                          className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                          required
                        />
                        <input
                          type="password"
                          value={sPassword}
                          onChange={(e) => setSPassword(e.target.value)}
                          placeholder="Password (min 6 chars) *"
                          className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                          required
                        />
                        <input
                          value={sPhone}
                          onChange={(e) => setSPhone(e.target.value)}
                          placeholder="WhatsApp / Mobile"
                          className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
                        />
                        <select
                          value={sFixture}
                          onChange={(e) => setSFixture(e.target.value)}
                          className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white md:col-span-2"
                        >
                          <option value="All Tournament Matches">All Tournament Matches</option>
                          {matches.map((m) => {
                            const label = `${m.team_a?.name || 'Team A'} vs ${m.team_b?.name || 'Team B'}`;
                            return (
                              <option key={m.id} value={label}>
                                {label}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                      <button
                        type="submit"
                        disabled={savingScorer}
                        className="px-5 py-2.5 rounded-xl bg-[#16A36A] text-white text-xs font-extrabold"
                      >
                        {savingScorer ? 'Creating...' : 'Create Scorer Account'}
                      </button>
                    </form>

                    <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
                      <h2 className="font-black text-slate-900 text-sm">
                        Active Ground Scorers ({scorers.length})
                      </h2>
                      {scorers.length === 0 ? (
                        <p className="text-xs text-slate-500">Abhi koi scorer assigned nahi hai.</p>
                      ) : (
                        scorers.map((sc) => (
                          <div
                            key={sc.id}
                            className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-100"
                          >
                            <div>
                              <p className="text-sm font-bold text-slate-900">{sc.name}</p>
                              <p className="text-xs text-slate-500">
                                ID: {sc.username} • Pass: Encrypted • {sc.assigned_match || 'All Matches'}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(
                                    `Portal: ${window.location.origin}/login\nID: ${sc.username}`
                                  );
                                  showWebToast('success', 'Copied', 'Scorer login ID copied.');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold"
                              >
                                <Copy className="w-3 h-3" />
                                Copy
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const np = prompt(`New password for ${sc.name} (min 6 chars):`);
                                  if (!np || np.length < 6) return;
                                  await resetPasswordAsync(sc.username, np);
                                  showWebToast('success', 'Password Reset', `${sc.name} password updated.`);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold"
                              >
                                Reset Pass
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!confirm(`Revoke ${sc.name}?`)) return;
                                  await deleteManagedAccount(sc.id);
                                  showWebToast('success', 'Revoked', sc.name);
                                  loadAll(session);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-red-50 text-red-600 border border-red-200 text-xs font-bold"
                              >
                                Revoke
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {section === 'rules' && isOrganizerOrAdmin && (
                  <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h1 className="text-lg font-black text-slate-900">
                        Tournament Rules (English + Hindi)
                      </h1>
                      <select
                        value={ruleTournamentId}
                        onChange={(e) => setRuleTournamentId(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                      >
                        {tournaments.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {BILINGUAL_RULES.map((rule) => {
                        const active = activeRuleIds.includes(rule.id);
                        return (
                          <label
                            key={rule.id}
                            className={`flex items-start gap-2.5 p-3 rounded-2xl border cursor-pointer transition-colors ${
                              active
                                ? 'bg-emerald-50/70 border-[#16A36A]'
                                : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={active}
                              onChange={() =>
                                setActiveRuleIds((prev) =>
                                  active
                                    ? prev.filter((id) => id !== rule.id)
                                    : [...prev, rule.id]
                                )
                              }
                              className="mt-0.5 accent-[#16A36A]"
                            />
                            <span className="text-xs">
                              <span className="font-bold text-slate-900 block">
                                {rule.en}
                              </span>
                              <span className="text-slate-600 block mt-0.5">
                                {rule.hi}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={savingRules}
                      onClick={handleSaveRules}
                      className="px-6 py-2.5 rounded-xl bg-[#16A36A] text-white text-xs font-extrabold"
                    >
                      {savingRules ? 'Saving...' : 'Save Rules to Tournament'}
                    </button>
                  </div>
                )}

                {section === 'ledger' && isOrganizerOrAdmin && (
                  <div className="space-y-4">
                    <div className="bg-white rounded-3xl border border-slate-200 p-5">
                      <h1 className="text-lg font-black text-slate-900 mb-3">
                        Entry Fee Collection Summary
                      </h1>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-100">
                          <p className="text-[11px] font-bold text-emerald-700 uppercase">
                            Approved Collections
                          </p>
                          <p className="text-2xl font-black text-emerald-900">
                            ₹
                            {approvedRegs.reduce(
                              (sum, r) => sum + (Number(r.amount_paid) || 0),
                              0
                            )}
                          </p>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-100">
                          <p className="text-[11px] font-bold text-amber-700 uppercase">
                            Pending Verification
                          </p>
                          <p className="text-2xl font-black text-amber-900">
                            ₹
                            {pendingRegs.reduce(
                              (sum, r) => sum + (Number(r.amount_paid) || 0),
                              0
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                    <HostExpenseLedger />
                  </div>
                )}

                {section === 'profile' && (
                  <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                    <h1 className="text-lg font-black text-slate-900">
                      Profile & Account Settings
                    </h1>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                        <p className="text-[11px] text-slate-400 font-bold uppercase">Name</p>
                        <p className="font-bold text-slate-900">{session.name}</p>
                      </div>
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                        <p className="text-[11px] text-slate-400 font-bold uppercase">Email / ID</p>
                        <p className="font-bold text-slate-900">{session.loginId}</p>
                      </div>
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                        <p className="text-[11px] text-slate-400 font-bold uppercase">Phone</p>
                        <p className="font-bold text-slate-900">{session.phone || 'Not set'}</p>
                      </div>
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                        <p className="text-[11px] text-slate-400 font-bold uppercase">Active Role</p>
                        <p className="font-bold text-[#16A36A] uppercase">{session.role}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => setShowAccountModal(true)}
                        className="px-5 py-2.5 rounded-xl bg-[#16A36A] text-white text-xs font-extrabold"
                      >
                        Edit Profile / Change Password
                      </button>
                      {hasDualRole && (
                        <button
                          type="button"
                          onClick={handleSwitchDualRole}
                          className="px-5 py-2.5 rounded-xl bg-[#F4B942] text-[#102D24] text-xs font-extrabold"
                        >
                          Switch to {session.role === 'organizer' ? 'Team Captain' : 'Organizer'}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {editingTournament && (
        <TournamentEditModal
          tournament={editingTournament}
          isAdmin={session.role === 'admin'}
          onClose={() => setEditingTournament(null)}
          onSaved={() => {
            setEditingTournament(null);
            loadAll(session);
          }}
        />
      )}

      {showAccountModal && (
        <AccountSettingsModal
          session={session}
          onClose={() => setShowAccountModal(false)}
          onUpdated={(updated) => {
            setSession(updated);
            loadAll(updated);
          }}
        />
      )}
    </div>
  );
}
