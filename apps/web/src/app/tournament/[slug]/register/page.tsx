'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { formatDateRangeDMY, formatDateTimeDMY } from '../../../../lib/dateUtils';
import {
  Trophy,
  ArrowLeft,
  Users,
  CheckCircle2,
  AlertCircle,
  QrCode,
  CreditCard,
  Copy,
  Share2,
  Plus,
  Trash2,
  ShieldCheck,
  Calendar,
  MapPin,
  Phone,
  Sparkles,
  Lock,
  Key,
  Eye,
  EyeOff,
  UserCheck,
} from 'lucide-react';
import ImageUpload from '../../../../components/ImageUpload';
import { supabase, isSupabaseConfigured } from '../../../../lib/supabaseClient';
import { Tournament } from '@cricketmitra/shared';
import { saveManagedAccount, saveSession, UserSession } from '../../../../lib/authService';
import { sendNewTeamRegisteredAlertToHost } from '../../../../lib/emailAlerts';

interface SquadMember {
  name: string;
  role: 'Batsman' | 'Bowler' | 'All-Rounder' | 'Wicket-Keeper';
  batting_style?: 'Right-Handed' | 'Left-Handed';
  bowling_style?: string;
  photo_url?: string;
  phone?: string;
  locality?: string;
}

export default function TournamentTeamRegisterPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params?.slug as string;

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [loading, setLoading] = useState(true);
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [rulesChecked, setRulesChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [registrationReceipt, setRegistrationReceipt] = useState<{
    id: string;
    teamName: string;
    captainName: string;
    loginId?: string;
    password?: string;
    utrNumber: string;
    tournamentName: string;
    amountPaid: number;
    submittedAt: string;
  } | null>(null);

  // Form Fields
  const [teamName, setTeamName] = useState('');
  const [shortName, setShortName] = useState('');
  const [villageLocality, setVillageLocality] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [captainName, setCaptainName] = useState('');
  const [captainPhone, setCaptainPhone] = useState('');
  const [captainEmail, setCaptainEmail] = useState('');
  const [managerName, setManagerName] = useState('');
  const [managerPhone, setManagerPhone] = useState('');

  // Team Manager Account Credentials
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loggedInUser, setLoggedInUser] = useState<UserSession | null>(null);
  const [teamLoginId, setTeamLoginId] = useState('');
  const [teamPassword, setTeamPassword] = useState('');
  const [confirmTeamPassword, setConfirmTeamPassword] = useState('');
  const [showTeamPassword, setShowTeamPassword] = useState(false);

  // Payment Fields
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'cash'>('upi');
  const [utrNumber, setUtrNumber] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [declaredRules, setDeclaredRules] = useState(false);
  const [isReEntry, setIsReEntry] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [existingPlayerNames, setExistingPlayerNames] = useState<string[]>([]);

  // Squad Members (Zero pre-filled locality)
  const [squad, setSquad] = useState<SquadMember[]>([
    { name: '', role: 'Batsman', locality: '' },
    { name: '', role: 'Batsman', locality: '' },
    { name: '', role: 'Wicket-Keeper', locality: '' },
    { name: '', role: 'All-Rounder', locality: '' },
    { name: '', role: 'All-Rounder', locality: '' },
    { name: '', role: 'Bowler', locality: '' },
    { name: '', role: 'Bowler', locality: '' },
    { name: '', role: 'Bowler', locality: '' },
  ]);

  // Load tournament info
  useEffect(() => {
    async function loadTourney() {
      if (isSupabaseConfigured && supabase) {
        try {
          const { data } = await supabase
            .from('tournaments')
            .select('*')
            .eq('slug', slug)
            .single();
          if (data) {
            setTournament(data as Tournament);
            setLoading(false);
            supabase
              .from('players')
              .select('full_name')
              .order('full_name', { ascending: true })
              .limit(250)
              .then(({ data: pRows }) => {
                if (Array.isArray(pRows)) {
                  setExistingPlayerNames(
                    pRows.map((p: any) => String(p.full_name || '').trim()).filter(Boolean)
                  );
                }
              });
            return;
          }
        } catch (err) {
          console.warn('Error fetching tourney:', err);
        }
      }
      setTournament(null);
      setLoading(false);
    }
    loadTourney();
  }, [slug]);

  const addPlayer = () => {
    if (squad.length < 16) {
      setSquad([...squad, { name: '', role: 'All-Rounder', locality: villageLocality }]);
    }
  };

  const removePlayer = (index: number) => {
    if (squad.length > 1) {
      setSquad(squad.filter((_, idx) => idx !== index));
    }
  };

  const updatePlayer = (index: number, field: keyof SquadMember, val: string) => {
    const updated = [...squad];
    updated[index] = { ...updated[index], [field]: val };
    setSquad(updated);
  };

  const handleCopyUpi = () => {
    const upi =
      (tournament as any)?.organizer_upi_id ||
      (tournament?.prize_details as any)?.organizer_upi_id ||
      '';
    if (!upi) return;
    navigator.clipboard.writeText(upi);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!teamName.trim()) {
      setFormError('Please enter your Team Name.');
      return;
    }
    if (!captainName.trim()) {
      setFormError('Please enter Captain Name.');
      return;
    }
    if (!captainPhone.trim()) {
      setFormError('Please enter Captain WhatsApp / Contact Number.');
      return;
    }
    if (authMode === 'login') {
      if (!loggedInUser) {
        setFormError('Please sign in with your existing account in Section 3 first.');
        return;
      }
    } else {
      if (!teamPassword.trim() || teamPassword.length < 6) {
        setFormError('Please create an account password for your Team Manager account (minimum 6 characters).');
        return;
      }
      if (teamPassword !== confirmTeamPassword) {
        setFormError('Account Password and Confirm Password do not match.');
        return;
      }
    }
    if (paymentMethod === 'upi' && (tournament?.entry_fee || 0) > 0 && utrNumber.trim().length < 8) {
      setFormError('Please enter a valid 12-digit UPI UTR / Transaction Reference Number (min 8 chars).');
      return;
    }
    if (!declaredRules) {
      setFormError('Please accept the eligibility declaration and tournament rules.');
      return;
    }

    // Filter valid players
    const validPlayers = squad.filter((p) => p.name.trim().length > 0);
    if (validPlayers.length < 4) {
      setFormError('Please enter at least 4 registered squad players (Captain + playing core).');
      return;
    }

    // Enforce Organizer Tournament Rules with Explicit Override Confirmation
    const maxSquadLimit = Number((tournament?.prize_details as any)?.max_squad_size) || 15;
    if (validPlayers.length > maxSquadLimit) {
      const okBreakSquad = window.confirm(
        `⚠️ Tournament Rule Warning: Maximum squad size is ${maxSquadLimit} players, but you entered ${validPlayers.length}.\n\nDo you want to break/override this rule (only if authorized by the Organizer)?`
      );
      if (!okBreakSquad) {
        setFormError(`Rule Enforcement: Squad size cannot exceed ${maxSquadLimit} players unless Organizer override is confirmed.`);
        return;
      }
    }
    const allowReentryRule = Boolean((tournament?.prize_details as any)?.allow_team_reentry);
    if (isReEntry && !allowReentryRule) {
      const okBreakReentry = window.confirm(
        '⚠️ Tournament Rule Warning: This tournament is Strict Knockout (Team Re-Entry is disabled).\n\nDo you want to break/override this rule (only if authorized by the Organizer)?'
      );
      if (!okBreakReentry) {
        setFormError('Rule Enforcement: Team Re-Entry is not permitted by tournament rules unless Organizer override is confirmed.');
        return;
      }
    }

    setSubmitting(true);
    if (isSupabaseConfigured && supabase && tournament?.id) {
      try {
        const { data: existingRegs } = await supabase
          .from('tournament_registrations')
          .select('team_name, captain_phone, status')
          .eq('tournament_id', tournament.id)
          .neq('status', 'rejected');
        const normTeam = teamName.trim().toLowerCase();
        const tailPhone = captainPhone.replace(/\D/g, '').slice(-10);
        const dup = (existingRegs || []).find((r: any) => {
          const sameTeam = String(r.team_name || '').trim().toLowerCase() === normTeam;
          const rTail = String(r.captain_phone || '').replace(/\D/g, '').slice(-10);
          const samePhone = tailPhone.length === 10 && rTail === tailPhone;
          return sameTeam || samePhone;
        });
        if (dup) {
          setSubmitting(false);
          setFormError(`Team "${teamName.trim()}" or this captain mobile is already registered for this tournament.`);
          return;
        }
      } catch {
        // Proceed if duplicate check fails
      }
    }
    const regId = `REG-${Date.now().toString(36).toUpperCase()}`;

    const cleanTeamLoginId =
      teamLoginId.trim() ||
      captainPhone.replace(/\D/g, '') ||
      `team_${teamName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}`;

    const paidAmount =
      isReEntry && (tournament as any)?.team_reentry_fee
        ? Number((tournament as any).team_reentry_fee)
        : paymentMethod === 'upi'
        ? advanceRequired > 0
          ? advanceRequired
          : tournament?.entry_fee || 0
        : 0;

    const payload = {
      tournament_id: tournament?.id,
      team_name: teamName.trim(),
      captain_name: captainName.trim(),
      captain_phone: captainPhone.trim(),
      city_village: villageLocality.trim(),
      logo_url: logoUrl || null,
      utr_number: entryFee === 0 ? 'FREE_ENTRY' : paymentMethod === 'upi' ? utrNumber.trim() : 'CASH_ON_GROUND',
      payment_method: entryFee === 0 ? 'free' : paymentMethod,
      amount_paid: entryFee === 0 ? 0 : paidAmount,
      status: 'pending_approval',
      payment_status: entryFee === 0 || paymentMethod === 'upi' ? 'verified' : 'pay_on_ground',
      notes: `${isReEntry ? '[RE-ENTRY] ' : ''}Registered via Web Portal. Email: ${captainEmail.trim() || 'N/A'}. Manager: ${managerName || 'N/A'} (${managerPhone || 'N/A'}). Account: ${cleanTeamLoginId.toLowerCase()}`,
      squad: validPlayers,
    };

    if (captainEmail.trim()) {
      fetch('/api/notifications/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: captainEmail.trim(),
          subject: `Registration Received: ${teamName.trim()} — ${tournament?.name || 'CricketMitra'}`,
          title: 'Tournament Registration Received',
          message: `Hello ${captainName.trim()},\n\nWe have received your registration for "${teamName.trim()}" (${villageLocality.trim()}) in ${tournament?.name || 'the tournament'}.\n\nYou will receive an email update once the organizer approves your team.`,
        }),
      }).catch(() => {});
    }

    try {
      if (isSupabaseConfigured && supabase && tournament?.id) {
        if (!isReEntry) {
          const { data: dupRows } = await supabase
            .from('tournament_registrations')
            .select('id, team_name')
            .eq('tournament_id', tournament.id)
            .ilike('team_name', teamName.trim());
          if (dupRows && dupRows.length > 0) {
            setFormError(`Team "${teamName.trim()}" is already registered in this tournament.`);
            return;
          }
        }
        const { error: insertError } = await supabase
          .from('tournament_registrations')
          .insert([payload]);
        if (insertError) {
          setFormError(`Database Error: Could not submit registration (${insertError.message}).`);
          return;
        }
        // Sync squad players to public players directory (managed by Captain, no separate player login)
        for (const p of validPlayers) {
          const pName = p.name.trim();
          const slugVal = `${pName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString(36).slice(-4)}`;
          const { data: existingP } = await supabase
            .from('players')
            .select('id')
            .ilike('full_name', pName)
            .limit(1);
          if (!existingP || existingP.length === 0) {
            await supabase.from('players').insert([
              {
                full_name: pName,
                slug: slugVal,
                playing_role: p.role || 'All-Rounder',
                batting_style: p.batting_style || 'Right-Handed',
                bowling_style: p.bowling_style || 'None',
                city: villageLocality.trim() || 'Local',
              },
            ]);
          }
        }
      }
    } catch (err: any) {
      setFormError(`Registration failed: ${err?.message || 'Unable to reach Supabase.'}`);
      return;
    }

    // 1. Create Team Manager Account (only if registering new account)
    try {
      if (authMode === 'register') {
        await saveManagedAccount({
          role: 'team_manager',
          name: captainName.trim(),
          username: cleanTeamLoginId.toLowerCase(),
          password: teamPassword.trim(),
          phone: captainPhone.trim(),
          tournament_name: tournament?.name || 'Tournament',
          tournament_id: tournament?.id,
          assigned_match: 'Team Captain / Squad Manager',
          status: 'active',
        });
      }

      // 2. Establish active session
      const session: UserSession = loggedInUser || {
        id: `usr-tm-${Date.now()}`,
        loginId: cleanTeamLoginId.toLowerCase(),
        name: captainName.trim(),
        role: 'team_manager',
        phone: captainPhone.trim(),
        locality: villageLocality.trim(),
        teamName: teamName.trim(),
        tournamentName: tournament?.name,
        authenticatedAt: new Date().toISOString(),
      };
      saveSession(session);

      // 3. Dispatch automated email alert to tournament organizer
      sendNewTeamRegisteredAlertToHost(
        'cricketmitraofficial@gmail.com',
        teamName.trim(),
        captainName.trim(),
        captainPhone.trim(),
        tournament?.name || 'Cricket Tournament',
        utrNumber.trim() || 'CASH_ON_GROUND'
      );
    } catch (err) {
      console.warn('Error saving team manager account:', err);
    }

    setRegistrationReceipt({
      id: regId,
      teamName: teamName.trim(),
      captainName: captainName.trim(),
      loginId: cleanTeamLoginId.toLowerCase(),
      password: teamPassword.trim(),
      utrNumber: utrNumber.trim() || 'CASH_ON_GROUND',
      tournamentName: tournament?.name || 'Tournament',
      amountPaid: tournament?.entry_fee || 0,
      submittedAt: formatDateTimeDMY(new Date()),
    });

    setSubmitting(false);
    setSubmitted(true);
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-3">
        <div className="w-10 h-10 border-4 border-[#16A36A] border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs text-slate-500 font-bold">Loading Tournament Registration Form...</p>
      </div>
    );
  }

  if (submitted && registrationReceipt) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10 space-y-6">
        <div className="bg-white rounded-3xl border border-emerald-200 shadow-xl overflow-hidden p-6 sm:p-8 text-center space-y-6">
          <div className="w-16 h-16 bg-emerald-100 text-[#16A36A] rounded-full flex items-center justify-center mx-auto shadow-inner">
            <CheckCircle2 size={36} />
          </div>

          <div>
            <span className="bg-emerald-100 text-emerald-800 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider">
              Registration Submitted Successfully
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-[#102D24] mt-3">
              {registrationReceipt.teamName}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Your team registration for <strong className="text-slate-800">{registrationReceipt.tournamentName}</strong> has been received by the organizing committee.
            </p>
          </div>

          <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 text-left space-y-3 text-xs sm:text-sm">
            <div className="flex justify-between border-b pb-2">
              <span className="text-slate-500">Registration Ref ID:</span>
              <span className="font-mono font-bold text-[#102D24]">{registrationReceipt.id}</span>
            </div>
            <div className="flex justify-between border-b pb-2">
              <span className="text-slate-500">Captain / Point of Contact:</span>
              <span className="font-bold text-slate-800">{registrationReceipt.captainName} ({captainPhone})</span>
            </div>
            <div className="flex justify-between border-b pb-2">
              <span className="text-slate-500">Payment Status:</span>
              <span className="font-bold text-emerald-700">
                {paymentMethod === 'upi' ? `Verified (UTR: ${registrationReceipt.utrNumber})` : 'Pay Cash on Ground'}
              </span>
            </div>
            <div className="flex justify-between border-b pb-2">
              <span className="text-slate-500">Entry Fee:</span>
              <span className="font-bold text-slate-800">₹{registrationReceipt.amountPaid}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Submitted Timestamp:</span>
              <span className="font-mono text-slate-600 text-xs">{registrationReceipt.submittedAt}</span>
            </div>
          </div>

          {/* Team Manager Account Credentials Card */}
          <div className="bg-emerald-950 text-white rounded-2xl p-5 border border-emerald-800 text-left space-y-3">
            <div className="flex items-center gap-2 text-emerald-400 font-black text-xs uppercase tracking-wider">
              <UserCheck size={16} />
              <span>Team Manager Account Activated</span>
            </div>
            <p className="text-xs text-emerald-100">
              Use these credentials to sign in at <code className="bg-emerald-900 px-1.5 py-0.5 rounded text-white font-mono">/login</code> to access your Team Dashboard. All players in your squad are managed exclusively from your team account — individual players do not need separate accounts.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs font-mono">
              <div className="bg-emerald-900/60 p-3 rounded-xl border border-emerald-700/50">
                <span className="text-[10px] text-emerald-300 uppercase block font-bold">Team Login ID:</span>
                <span className="font-bold text-white text-sm select-all">{registrationReceipt.loginId}</span>
              </div>
              <div className="bg-emerald-900/60 p-3 rounded-xl border border-emerald-700/50">
                <span className="text-[10px] text-emerald-300 uppercase block font-bold">Password:</span>
                <span className="font-bold text-emerald-100 text-xs">Use your chosen account password to sign in</span>
              </div>
            </div>
          </div>

          <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5 text-left">
            <ShieldCheck size={18} className="text-amber-700 shrink-0 mt-0.5" />
            <div>
              <strong>Next Steps:</strong> Your Team &amp; Captain account is ready! Download the CricketMitra Android App to manage squad players, player photos, batting/bowling styles, and match updates.
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href="/download"
              className="flex-1 bg-[#16A36A] hover:bg-emerald-600 text-white font-black py-3.5 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow"
            >
              <UserCheck size={16} />
              <span>Download Android App</span>
            </Link>
            <Link
              href={`/tournament/${slug}`}
              className="bg-[#102D24] hover:bg-slate-800 text-white font-bold py-3.5 px-4 rounded-xl text-xs sm:text-sm transition-all text-center"
            >
              Back to Tournament
            </Link>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `🏏 My team *${registrationReceipt.teamName}* has officially registered for *${registrationReceipt.tournamentName}* on CricketMitra! Ref ID: ${registrationReceipt.id}`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold py-3.5 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs"
            >
              <Share2 size={16} />
              <span>WhatsApp Share</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  const rawOrganizerUpi = String(
    (tournament as any)?.organizer_upi_id ||
      (tournament?.prize_details as any)?.organizer_upi_id ||
      ''
  ).trim();
  const organizerUpi =
    rawOrganizerUpi && !rawOrganizerUpi.includes('@') && /^\d{10}$/.test(rawOrganizerUpi.replace(/\D/g, ''))
      ? `${rawOrganizerUpi.replace(/\D/g, '')}@upi`
      : rawOrganizerUpi;
  const entryFee = tournament?.entry_fee || 0;
  const advanceRequired =
    (tournament as any)?.advance_deposit_fee ??
    (tournament?.prize_details as any)?.advance_deposit_fee ??
    0;
  const qrPayAmount = advanceRequired > 0 ? advanceRequired : entryFee;
  const upiUri = `upi://pay?pa=${encodeURIComponent(organizerUpi)}&pn=${encodeURIComponent(
    tournament?.name || 'Cricket Tournament'
  )}&am=${qrPayAmount}&cu=INR&tn=${encodeURIComponent(
    `Entry Fee: ${teamName || 'Team'} (${tournament?.name || 'Tournament'})`
  )}`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
    upiUri
  )}`;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Back Link */}
      <Link
        href={`/tournament/${slug}`}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#102D24]"
      >
        <ArrowLeft size={16} />
        <span>Back to {tournament?.name}</span>
      </Link>

      {/* Header Spotlight Card */}
      <div className="bg-[#102D24] rounded-3xl p-6 sm:p-8 text-white space-y-4 border border-emerald-900 shadow-lg">
        <div className="flex flex-wrap items-center gap-2">
          <span className="bg-[#16A36A] text-white text-[11px] font-black px-3 py-1 rounded-full uppercase">
            Official Team Registration
          </span>
          <span className="bg-emerald-900 text-emerald-200 text-[11px] font-bold px-3 py-1 rounded-full">
            {tournament?.match_type} • {tournament?.overs} Overs
          </span>
          <span className="bg-[#F4B942] text-[#102D24] text-[11px] font-bold px-3 py-1 rounded-full">
            {tournament?.ball_type === 'green_tennis' ? 'Green Tennis Ball' : 'Red Tennis Ball'}
          </span>
        </div>

        <div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
            Register Team for {tournament?.name}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-200 mt-1 max-w-2xl">
            Fill in your team details, captain contact, and playing squad for official tournament fixtures.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-emerald-800 text-xs">
          <div>
            <div className="text-slate-400 font-bold uppercase text-[10px]">Venue Ground</div>
            <div className="font-semibold text-white">{tournament?.venue_name}</div>
          </div>
          <div>
            <div className="text-slate-400 font-bold uppercase text-[10px]">Dates</div>
            <div className="font-semibold text-white">{formatDateRangeDMY(tournament?.start_date, tournament?.end_date)}</div>
          </div>
          <div>
            <div className="text-slate-400 font-bold uppercase text-[10px]">1st Prize</div>
            <div className="font-black text-[#F4B942]">₹{tournament?.prize_first.toLocaleString('en-IN')}</div>
          </div>
          <div>
            <div className="text-slate-400 font-bold uppercase text-[10px]">Entry Fee</div>
            <div className="font-black text-white">{entryFee > 0 ? `₹${entryFee}` : 'FREE ENTRY'}</div>
          </div>
        </div>
      </div>

      {formError && (
        <div className="p-4 bg-red-50 border border-red-300 rounded-2xl flex items-center gap-3 text-red-900 font-bold text-xs sm:text-sm">
          <AlertCircle size={20} className="text-red-600 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {/* Rules-First Gate before Team Joining Form */}
      {!rulesAccepted ? (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-emerald-200 shadow-lg space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <ShieldCheck size={24} className="text-[#16A36A]" />
            <div>
              <h2 className="text-lg font-black text-[#102D24]">
                Tournament Rules &amp; Eligibility (Read Before Joining)
              </h2>
              <p className="text-xs text-slate-500">
                Read and accept the tournament rules before opening the team entry form.
              </p>
            </div>
          </div>

          <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 bg-[#F4F7F5] p-4 rounded-2xl border border-slate-200">
            <li>• <strong>Match Format:</strong> {tournament?.overs || 20} Overs • {tournament?.ball_type?.replace('_', ' ').toUpperCase()}</li>
            <li>• <strong>Entry Fee:</strong> {entryFee > 0 ? `₹${entryFee}` : 'FREE ENTRY'}</li>
            <li>• <strong>Re-Entry Rule:</strong> {tournament?.allow_team_reentry ? 'Allowed (with re-entry fee)' : 'Not Allowed once eliminated'}</li>
            <li>• <strong>Player Rule:</strong> {tournament?.allow_multi_team_player_in_same_tournament ? 'Multi-team allowed' : 'One player can play for only 1 team in this tournament'}</li>
            {(tournament?.rules || []).map((rule, idx) => (
              <li key={idx}>• {rule}</li>
            ))}
          </ul>

          <label className="flex items-start gap-2.5 text-xs font-bold text-[#102D24] cursor-pointer">
            <input
              type="checkbox"
              checked={rulesChecked}
              onChange={(e) => setRulesChecked(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#16A36A]"
            />
            <span>
              Main is tournament ke sabhi rules aur Fair Play guidelines ko accept karta hoon.
            </span>
          </label>

          <button
            type="button"
            disabled={!rulesChecked}
            onClick={() => setRulesAccepted(true)}
            className="w-full py-3.5 rounded-2xl bg-[#102D24] hover:bg-[#16A36A] disabled:opacity-40 text-white text-sm font-black transition-colors"
          >
            Accept Rules &amp; Open Join Form →
          </button>
        </div>
      ) : (
      /* Main Registration Form */
      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Section 1: Team Information */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#16A36A] flex items-center justify-center font-black text-sm">
              1
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#102D24]">
                Team Profile & Identity
              </h2>
              <p className="text-xs text-slate-500">Name of the team and local village/locality</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Team Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter your team name"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Short Name / Abbr. (3-4 chars)
                  </label>
                  <input
                    type="text"
                    maxLength={5}
                    placeholder="e.g. SSK"
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value.toUpperCase())}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Village / Locality *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter city, village, or locality"
                    value={villageLocality}
                    onChange={(e) => setVillageLocality(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                  />
                </div>
              </div>
            </div>

            {/* Team Logo Photo Upload */}
            <div>
              <ImageUpload
                label="Team Logo / Crest"
                value={logoUrl}
                onChange={setLogoUrl}
                aspectRatio="square"
                placeholderText="Upload Team Logo"
                helperText="Square crest photo"
                presets={[
                  { label: '🏏 Ball', url: '/favicon.svg' },
                  { label: '🏆 Gold', url: '/icon-192.png' },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Section 2: Captain & Contact */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#16A36A] flex items-center justify-center font-black text-sm">
              2
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#102D24]">
                Captain & Manager Contact
              </h2>
              <p className="text-xs text-slate-500">Official point of contact for match timings and toss call</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Captain Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="Enter captain full name"
                value={captainName}
                onChange={(e) => setCaptainName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Captain WhatsApp / Mobile *
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                required
                placeholder="Enter 10-digit mobile number"
                value={captainPhone}
                onChange={(e) => setCaptainPhone(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Captain Email (Approval &amp; Fixture Alerts)
              </label>
              <input
                type="email"
                placeholder="Enter captain email address"
                value={captainEmail}
                onChange={(e) => setCaptainEmail(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Manager / Coach Name (Optional)
              </label>
              <input
                type="text"
                placeholder="Enter manager full name (optional)"
                value={managerName}
                onChange={(e) => setManagerName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Manager Mobile Number (Optional)
              </label>
              <input
                type="tel"
                placeholder="Enter manager mobile number (optional)"
                value={managerPhone}
                onChange={(e) => setManagerPhone(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
              />
            </div>
          </div>
        </div>

        {/* Section 3: Team Manager Account & Login Credentials */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#16A36A] flex items-center justify-center font-black text-sm">
                3
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#102D24]">
                  Account &amp; Credentials
                </h2>
                <p className="text-xs text-slate-500">
                  Use your existing account or create a new one
                </p>
              </div>
            </div>
            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setLoggedInUser(null);
                }}
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  authMode === 'register' ? 'bg-white text-[#102D24] shadow-xs' : 'text-slate-600'
                }`}
              >
                New Account
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  authMode === 'login' ? 'bg-[#16A36A] text-white shadow-xs' : 'text-slate-600'
                }`}
              >
                Already Have Account
              </button>
            </div>
          </div>

          {authMode === 'login' && (
            <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 space-y-3">
              {loggedInUser ? (
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-900">
                  <span>Signed in as: {loggedInUser.name} ({loggedInUser.loginId})</span>
                  <button
                    type="button"
                    onClick={() => setLoggedInUser(null)}
                    className="text-red-600 underline"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Email ID or Mobile *
                    </label>
                    <input
                      type="text"
                      value={teamLoginId}
                      onChange={(e) => setTeamLoginId(e.target.value)}
                      placeholder="Email or Mobile"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                      Password *
                    </label>
                    <input
                      type="password"
                      value={teamPassword}
                      onChange={(e) => setTeamPassword(e.target.value)}
                      placeholder="Password"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={loginLoading}
                    onClick={async () => {
                      setFormError(null);
                      if (!teamLoginId.trim() || !teamPassword.trim()) {
                        setFormError('Enter your Login ID and Password.');
                        return;
                      }
                      setLoginLoading(true);
                      try {
                        const res = await fetch('/api/auth/login', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            loginId: teamLoginId.trim(),
                            password: teamPassword.trim(),
                          }),
                        });
                        const data = await res.json();
                        if (!res.ok || !data.success || !data.session) {
                          setFormError(data.message || 'Invalid credentials.');
                        } else {
                          setLoggedInUser(data.session);
                          if (!captainName.trim() && data.session.name) setCaptainName(data.session.name);
                          if (!captainPhone.trim() && data.session.phone) setCaptainPhone(data.session.phone);
                          if (data.session.loginId) setTeamLoginId(data.session.loginId);
                        }
                      } catch {
                        setFormError('Login failed. Please try again.');
                      } finally {
                        setLoginLoading(false);
                      }
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#16A36A] hover:bg-emerald-600 text-white text-xs font-extrabold"
                  >
                    {loginLoading ? 'Verifying...' : 'Sign In & Verify'}
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="p-4 bg-emerald-50/80 rounded-2xl border border-emerald-200 text-xs text-emerald-950 space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-emerald-900">
              <ShieldCheck size={16} className="text-[#16A36A]" />
              <span>Full Squad Managed Exclusively by Team Account</span>
            </div>
            <p className="text-emerald-800">
              Individual players in your squad do <strong>NOT</strong> need separate accounts. As Team Captain / Manager, you will use this login ID and password to manage your full playing squad, update player details, and select the Playing XI on match days.
            </p>
          </div>

          {authMode === 'register' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Captain Email ID (Optional - defaults to Captain Mobile)
              </label>
              <div className="relative">
                <input
                  type="email"
                  placeholder={captainPhone ? captainPhone.replace(/\D/g, '') : "e.g. captain@domain.com or leave blank to use mobile"}
                  value={teamLoginId}
                  onChange={(e) => setTeamLoginId(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
                <UserCheck size={18} className="absolute right-3.5 top-3 text-slate-400" />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                If left empty, your Captain Mobile number ({captainPhone || 'provided above'}) will be used to sign in.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Account Password * (Min. 6 chars)
              </label>
              <div className="relative">
                <input
                  type={showTeamPassword ? 'text' : 'password'}
                  required
                  placeholder="Create a secure password"
                  value={teamPassword}
                  onChange={(e) => setTeamPassword(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
                <button
                  type="button"
                  onClick={() => setShowTeamPassword(!showTeamPassword)}
                  className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600"
                >
                  {showTeamPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Confirm Account Password *
              </label>
              <div className="relative">
                <input
                  type={showTeamPassword ? 'text' : 'password'}
                  required
                  placeholder="Repeat your password"
                  value={confirmTeamPassword}
                  onChange={(e) => setConfirmTeamPassword(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
                <Lock size={18} className="absolute right-3.5 top-3 text-slate-400" />
              </div>
            </div>
          </div>
          )}
        </div>

        {/* Section 4: Playing Squad (Dynamic Roster) */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#16A36A] flex items-center justify-center font-black text-sm">
                4
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#102D24]">
                  Playing Squad & Player Roles
                </h2>
                <p className="text-xs text-slate-500">Minimum 4 players required (Max 16). Additional players can be added.</p>
              </div>
            </div>

            <button
              type="button"
              onClick={addPlayer}
              className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-[#16A36A] font-bold px-3 py-1.5 rounded-xl text-xs transition-colors self-start sm:self-auto cursor-pointer"
            >
              <Plus size={15} />
              <span>Add Player</span>
            </button>
          </div>

          <div className="space-y-3">
            {squad.map((player, idx) => (
              <div
                key={idx}
                className="p-3 sm:p-4 bg-slate-50 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center"
              >
                <div className="sm:col-span-1 text-center font-black text-xs text-slate-400">
                  #{idx + 1}
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="text"
                    list="platform-players-list"
                    placeholder={`Player ${idx + 1} Name`}
                    value={player.name}
                    onChange={(e) => updatePlayer(idx, 'name', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <select
                    value={player.role}
                    onChange={(e) =>
                      updatePlayer(idx, 'role', e.target.value as SquadMember['role'])
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                  >
                    <option value="Batsman">Batsman</option>
                    <option value="Bowler">Bowler</option>
                    <option value="All-Rounder">All-Rounder</option>
                    <option value="Wicket-Keeper">Wicket-Keeper</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <select
                    value={player.batting_style || 'Right-Handed'}
                    onChange={(e) => updatePlayer(idx, 'batting_style', e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                  >
                    <option value="Right-Handed">Right-Hand Bat</option>
                    <option value="Left-Handed">Left-Hand Bat</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <select
                    value={player.bowling_style || 'None'}
                    onChange={(e) => updatePlayer(idx, 'bowling_style', e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                  >
                    <option value="None">No Bowl</option>
                    <option value="Right-Arm Fast">Right Fast</option>
                    <option value="Right-Arm Spin">Right Spin</option>
                    <option value="Left-Arm Fast">Left Fast</option>
                    <option value="Left-Arm Spin">Left Spin</option>
                  </select>
                </div>
                <div className="sm:col-span-1 text-center">
                  {squad.length > 4 && (
                    <button
                      type="button"
                      onClick={() => removePlayer(idx)}
                      className="text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            ))}
            <datalist id="platform-players-list">
              {existingPlayerNames.map((nm) => (
                <option key={nm} value={nm} />
              ))}
            </datalist>
          </div>
        </div>

        {/* Section 5: Entry Fee & Payment */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#16A36A] flex items-center justify-center font-black text-sm">
              5
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#102D24]">
                Entry Fee Payment & Verification
              </h2>
              <p className="text-xs text-slate-500">Official tournament entry fee settlement</p>
            </div>
          </div>

          {entryFee > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 flex flex-col items-center text-center space-y-3">
                <div className="text-xs font-black text-slate-500 uppercase tracking-wider">
                  {paymentMethod === 'cash'
                    ? 'Pay Cash on Ground'
                    : organizerUpi
                    ? 'Scan to Pay Entry Fee'
                    : 'Entry Fee Details'}
                </div>
                {paymentMethod === 'cash' ? (
                  <div className="space-y-2 py-5">
                    <div className="text-2xl font-black text-[#102D24]">
                      ₹{entryFee.toLocaleString('en-IN')}
                    </div>
                    <p className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                      Cash payment selected — no UPI/UTR needed now. Pay directly to the organizer on match day.
                    </p>
                  </div>
                ) : organizerUpi ? (
                  <>
                    <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={qrImageUrl}
                        alt="UPI QR Code"
                        width={180}
                        height={180}
                        className="rounded-xl mx-auto"
                      />
                    </div>
                    <div className="text-lg font-black text-[#102D24]">
                      ₹{qrPayAmount.toLocaleString('en-IN')}
                    </div>
                    <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-mono">
                      <span>{organizerUpi}</span>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="text-[#16A36A] hover:text-emerald-700 cursor-pointer"
                      >
                        {copiedUpi ? <CheckCircle2 size={15} /> : <Copy size={15} />}
                      </button>
                    </div>
                    <a
                      href={upiUri}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#102D24] hover:bg-[#163F33] text-white text-xs font-black"
                    >
                      <CreditCard size={14} />
                      <span>Open UPI App (Pay ₹{qrPayAmount})</span>
                    </a>
                  </>
                ) : (
                  <div className="space-y-2 py-4">
                    <div className="text-xl font-black text-[#102D24]">
                      ₹{entryFee.toLocaleString('en-IN')}
                    </div>
                    <p className="text-xs text-slate-600">
                      Organizer UPI ID not set. Select Pay on Ground (Cash) or contact Organizer.
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Payment Method *{' '}
                    {Number((tournament as any)?.advance_deposit_fee ?? 0) > 0 && (
                      <span className="text-[11px] font-black text-amber-700 ml-1">
                        (Minimum Advance ₹{(tournament as any).advance_deposit_fee} Mandatory)
                      </span>
                    )}
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('upi')}
                      className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        paymentMethod === 'upi'
                          ? 'border-[#16A36A] bg-emerald-50 text-emerald-900 shadow-xs'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      <CreditCard size={15} />
                      <span>UPI Online</span>
                    </button>
                    {advanceRequired === 0 && (
                      <button
                        type="button"
                        onClick={() => {
                        setPaymentMethod('cash');
                        setUtrNumber('');
                      }}
                        className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                          paymentMethod === 'cash'
                            ? 'border-[#16A36A] bg-emerald-50 text-emerald-900 shadow-xs'
                            : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        <Users size={15} />
                        <span>Pay on Ground (Cash)</span>
                      </button>
                    )}
                  </div>
                </div>

                {((tournament as any)?.allow_team_reentry ||
                  (tournament?.prize_details as any)?.allow_team_reentry) && (
                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={isReEntry}
                      onChange={(e) => setIsReEntry(e.target.checked)}
                      className="mt-0.5 accent-[#16A36A]"
                    />
                    <div>
                      <div className="font-black text-amber-950">
                        Re-Entry Team Registration (Fee: ₹
                        {(tournament as any)?.team_reentry_fee ||
                          (tournament?.prize_details as any)?.team_reentry_fee ||
                          entryFee}
                        )
                      </div>
                      <div className="text-amber-800 text-[11px]">
                        Check this if your team was eliminated earlier and is re-entering under Host rules.
                      </div>
                    </div>
                  </label>
                )}

                {paymentMethod === 'upi' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      12-Digit UPI Transaction Reference / UTR *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Enter 12-digit UPI UTR / reference ID"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Found in PhonePe / GooglePay / Paytm receipt after paying.
                    </p>
                  </div>
                )}

                {paymentMethod === 'cash' && (
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900">
                    <strong>Cash on Ground:</strong> Entry fee must be submitted in cash to the tournament organizer at the toss.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-xs text-emerald-900 font-bold flex items-center gap-2">
              <CheckCircle2 size={18} className="text-[#16A36A]" />
              <span>This tournament is Free Entry. No payment required.</span>
            </div>
          )}
        </div>

        {/* Section 6: Rules Declaration */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              required
              checked={declaredRules}
              onChange={(e) => setDeclaredRules(e.target.checked)}
              className="w-5 h-5 rounded text-[#16A36A] focus:ring-[#16A36A] mt-0.5"
            />
            <div className="text-xs text-slate-700 space-y-1">
              <p className="font-bold text-[#102D24]">
                Fair Play & Sportsmanship Commitment
              </p>
              <p className="text-slate-500">
                I hereby declare that all players in my squad will adhere to the umpires and committee decisions, respect match timings, and uphold fair play throughout the tournament. Any team abandoning a match midway or disputing official decisions forfeits the match (Walkover) and entry fee.
              </p>
            </div>
          </label>
        </div>

        {/* Submit Button */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#16A36A] hover:bg-emerald-600 active:scale-[0.99] text-white font-black py-4 px-6 rounded-2xl text-base shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {submitting ? (
              <span>Submitting Registration...</span>
            ) : (
              <>
                <CheckCircle2 size={20} />
                <span>Confirm & Submit Team Registration</span>
              </>
            )}
          </button>
        </div>
      </form>
      )}
    </div>
  );
}
