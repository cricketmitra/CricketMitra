'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Trophy,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  MapPin,
  Sparkles,
  Lock,
  Eye,
  EyeOff,
  Calendar,
  Phone,
  Info,
  LogIn,
  UserPlus,
  Share2,
  Copy,
  Check,
  MessageCircle,
} from 'lucide-react';
import ImageUpload from '../../../../components/ImageUpload';
import { supabase, isSupabaseConfigured } from '../../../../lib/supabaseClient';
import {
  getCurrentSession,
  saveManagedAccount,
  saveSession,
  loginWithCredentialsAsync,
  UserSession,
} from '../../../../lib/authService';
import { sendTournamentPublishedEmail, sendHostWelcomeEmail } from '../../../../lib/emailAlerts';

export default function NewTournamentPage() {
  const router = useRouter();
  const [existingSession, setExistingSession] = useState<UserSession | null>(null);

  // Auth Mode for non-logged in users: 'register' | 'login'
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');

  // Form Processing State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedReceipt, setSubmittedReceipt] = useState<{
    tournamentId: string;
    tournamentName: string;
    tournamentSlug: string;
    organizerName: string;
    organizerLoginId: string;
    organizerPassword?: string;
  } | null>(null);

  // 1. Organizer Account States (For New Registration)
  const [organizerName, setOrganizerName] = useState('');
  const [clubName, setClubName] = useState('');
  const [organizerPhone, setOrganizerPhone] = useState('+91 98765 43211');
  const [organizerLoginId, setOrganizerLoginId] = useState('');
  const [organizerPassword, setOrganizerPassword] = useState('');
  const [confirmOrganizerPassword, setConfirmOrganizerPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Organizer Sign-In States (For Existing Account)
  const [loginInputId, setLoginInputId] = useState('');
  const [loginInputPassword, setLoginInputPassword] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [rulesLanguageTab, setRulesLanguageTab] = useState<'hi' | 'en'>('en');
  const [receiptLang, setReceiptLang] = useState<'hi' | 'en'>('en');
  const [copiedReceiptLink, setCopiedReceiptLink] = useState(false);

  const PRESET_RULES_CATALOG: Array<{ id: string; en: string; hi: string; defaultOn: boolean }> = [
    { id: 'no_lbw', en: 'No LBW rule applicable for tennis/tape-ball matches.', hi: 'टेनिस व टेप-बॉल मैचों में LBW आउट मान्य नहीं होगा।', defaultOn: true },
    { id: 'free_hit', en: 'Free hit applies on all front-foot and height no-balls.', hi: 'सभी फ्रंट-फुट व हाइट नो-बॉल पर अगली गेंद फ्री हिट रहेगी।', defaultOn: true },
    { id: 'max_bowler_ov', en: 'Maximum overs per bowler applies according to match length.', hi: 'प्रति गेंदबाज अधिकतम ओवर सीमा मैच के अनुसार लागू होगी।', defaultOn: true },
    { id: 'umpire_final', en: 'Field umpire decision is final and binding on all participating squads.', hi: 'मैदान पर अंपायरों का निर्णय अंतिम एवं सर्वमान्य होगा।', defaultOn: true },
    { id: 'report_30m', en: 'Both teams must report 30 minutes before official match time.', hi: 'दोनों टीमों को निर्धारित समय से 30 मिनट पूर्व मैदान पर उपस्थित होना अनिवार्य है।', defaultOn: true },
    { id: 'super_over', en: 'Tied matches will be decided via a 1-over Super Over.', hi: 'मैच टाई होने पर 1 ओवर का सुपर ओवर खेला जाएगा।', defaultOn: true },
    { id: 'walkover_forfeit', en: 'Any team abandoning a match midway or disputing official decisions forfeits the match (Walkover) and entry fee.', hi: 'मैच बीच में छोड़ने या विवाद करने वाली टीम को वॉकओवर (हार) माना जाएगा और एंट्री फीस जब्त होगी।', defaultOn: true },
    { id: 'single_team_player', en: 'A player cannot represent more than one team in this tournament.', hi: 'एक खिलाड़ी इस टूर्नामेंट में एक से अधिक टीमों से नहीं खेल सकता।', defaultOn: true },
    { id: 'id_proof', en: 'Players must carry valid photo ID proof for ground verification if requested.', hi: 'आवश्यकता पड़ने पर खिलाड़ियों को ग्राउंड पर वैध फोटो पहचान पत्र दिखाना होगा।', defaultOn: true },
    { id: 'toss_15m', en: 'Coin toss will be conducted 15 minutes prior to start; late teams may face overs deduction.', hi: 'मैच शुरू होने से 15 मिनट पहले टॉस होगा; देरी करने वाली टीम के ओवर काटे जा सकते हैं।', defaultOn: true },
    { id: 'last_man', en: 'Last-man batting is allowed if only one batter remains.', hi: 'अंतिम एक बल्लेबाज शेष रहने पर भी बल्लेबाजी जारी रखने की अनुमति होगी।', defaultOn: false },
    { id: 'night_dew', en: 'Wet ball towel wiping or replacement is permitted after 5 overs in night/dew matches.', hi: 'रात्रि/ओस वाले मैचों में 5 ओवर के बाद गीली गेंद पोंछने या बदलने की अनुमति होगी।', defaultOn: false },
    { id: 'box_boundary', en: 'Local ground wall/tree boundary rules apply as briefed before toss.', hi: 'टॉस से पहले बताए गए स्थानीय ग्राउंड/दीवार बाउंड्री नियम लागू होंगे।', defaultOn: false },
    { id: 'mankad', en: 'Non-striker run-out (backing up too far) is legal as per ICC laws.', hi: 'गेंद फेंकने से पहले क्रीज से बाहर निकलने पर नॉन-स्ट्राइकर रन-आउट मान्य होगा।', defaultOn: false },
  ];

  const [selectedRuleIds, setSelectedRuleIds] = useState<string[]>(
    PRESET_RULES_CATALOG.filter((r) => r.defaultOn).map((r) => r.id)
  );
  const [extraCustomRule, setExtraCustomRule] = useState('');

  const syncChecklistToFormData = (nextIds: string[], customLine: string) => {
    const picked = PRESET_RULES_CATALOG.filter((r) => nextIds.includes(r.id));
    const enLines = picked.map((r, i) => `${i + 1}. ${r.en}`);
    const hiLines = picked.map((r, i) => `${i + 1}. ${r.hi}`);
    if (customLine.trim()) {
      enLines.push(`${enLines.length + 1}. ${customLine.trim()}`);
      hiLines.push(`${hiLines.length + 1}. ${customLine.trim()}`);
    }
    setFormData((prev) => ({
      ...prev,
      rules_english: enLines.join('\n'),
      rules_hindi: hiLines.join('\n'),
      last_man_batting: nextIds.includes('last_man'),
      super_over_on_tie: nextIds.includes('super_over'),
      allow_multi_team_player: !nextIds.includes('single_team_player'),
      lbw_rule: nextIds.includes('no_lbw') ? 'No (Tennis Standard)' : 'Yes (LBW Applicable)',
      free_hit_rule: nextIds.includes('free_hit') ? 'Yes (All No-Balls)' : 'No',
    }));
  };

  const todayIso = new Date().toISOString().split('T')[0];

  // 2. Tournament Details States (NO locality restrictions)
  const [formData, setFormData] = useState({
    name: '',
    locality: '',
    venue_name: '',
    start_date: todayIso,
    end_date: todayIso,
    registration_start_date: todayIso,
    registration_end_date: todayIso,
    format: 'group_knockout',
    match_type: 'T20',
    overs: 12,
    ball_type: 'green_tennis',
    schedule_mode: 'day_only',
    entry_fee: 0,
    advance_deposit_fee: 0,
    organizer_upi_id: '',
    organizer_upi_name: '',
    prize_first: 0,
    prize_second: 0,
    winner_trophy: '',
    man_of_the_series: '',
    team_limit: 16,
    contact_number: '',
    description: '',
    rules_hindi: '1. नो LBW नियम: टेनिस क्रिकेट में लेग बिफोर विकेट आउट नहीं होगा।\n2. नो-बॉल पर फ्री हिट: सभी नो-बॉल पर अगली गेंद फ्री हिट होगी।\n3. प्रति गेंदबाज अधिकतम 2/3 ओवर फेंकने की अनुमति होगी।\n4. ग्राउंड पर मुख्य अंपायर का निर्णय अंतिम एवं सर्वमान्य रहेगा।\n5. मैच समय से 30 मिनट पूर्व दोनों टीमों का मैदान पर उपस्थित होना अनिवार्य है।',
    rules_english: '1. No LBW rule applicable for tennis/tape ball matches.\n2. Free hit on all front-foot and height no-balls.\n3. Maximum overs per bowler applies according to match length.\n4. Field umpire decision is final and binding on all participating squads.\n5. Both teams must report 30 minutes before official match time.',
    banner_url: '',
    logo_url: '',
    lbw_rule: 'No (Tennis Standard / नो LBW)',
    free_hit_rule: 'Yes (All No-Balls)',
    box_boundary_rule: 'No Obstruction (Open Ground)',
    allow_team_reentry: false,
    team_reentry_fee: 0,
    allow_multi_team_player: false,
    max_overs_per_bowler: 2,
    max_squad_size: 15,
    last_man_batting: false,
    super_over_on_tie: true,
  });

  useEffect(() => {
    const sess = getCurrentSession();
    if (sess && sess.role === 'organizer') {
      setExistingSession(sess);
      setOrganizerName(sess.name);
      setClubName(sess.tournamentName || 'Sports Committee');
      setOrganizerPhone(sess.phone || '+91 98765 43211');
      setOrganizerLoginId(sess.loginId);
    }
  }, []);

  // Quick Sign In handler for existing organizers
  const handleQuickSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsAuthenticating(true);

    if (!loginInputId || !loginInputPassword) {
      setFormError('Please enter both your Login ID and Password.');
      setIsAuthenticating(false);
      return;
    }

    const res = await loginWithCredentialsAsync(loginInputId, loginInputPassword);
    setIsAuthenticating(false);

    if (res.success && res.session) {
      setExistingSession(res.session);
      setOrganizerName(res.session.name);
      setOrganizerLoginId(res.session.loginId);
      setOrganizerPhone(res.session.phone || '+91 98765 43211');
      setClubName(res.session.tournamentName || 'Sports Club');
      setFormError(null);
    } else {
      setFormError(res.message || 'Invalid Login ID or Password. Please verify and try again.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    // Tournament Validation
    if (!formData.name.trim()) {
      setFormError('Please enter Tournament Name.');
      return;
    }
    if (!formData.venue_name.trim()) {
      setFormError('Please enter Venue / Ground Name.');
      return;
    }

    const isNewAccount = !existingSession;
    if (isNewAccount) {
      if (!organizerName.trim()) {
        setFormError('Please enter Host / Organizer Full Name.');
        return;
      }
      if (!organizerLoginId.trim()) {
        setFormError('Please enter an Email ID for your Organizer Account.');
        return;
      }
      if (!organizerPassword.trim() || organizerPassword.length < 6) {
        setFormError('Organizer Password must be at least 6 characters long.');
        return;
      }
      if (organizerPassword !== confirmOrganizerPassword) {
        setFormError('Password and Confirm Password do not match.');
        return;
      }
    }

    setIsSubmitting(true);
    const tournamentSlug =
      formData.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') +
      '-' +
      Date.now().toString(36);

    const activeLoginId = isNewAccount
      ? organizerLoginId.trim().toLowerCase()
      : existingSession?.loginId || 'organizer';

    // 1. Create Organizer Account if new (with Duplicate Check)
    if (isNewAccount) {
      const res = await saveManagedAccount({
        role: 'organizer',
        name: `${organizerName.trim()} (${clubName.trim() || 'Tournament Host'})`,
        username: activeLoginId,
        password: organizerPassword.trim(),
        phone: organizerPhone.trim(),
        tournament_name: formData.name.trim(),
        assigned_match: 'Tournament Director',
        status: 'active',
      });

      if (!res.success) {
        setFormError(res.message || 'This account already exists. Please sign in instead.');
        setIsSubmitting(false);
        return;
      }

      const newSession: UserSession = {
        id: res.account?.id || `usr-org-${Date.now()}`,
        loginId: activeLoginId,
        name: organizerName.trim(),
        role: 'organizer',
        phone: organizerPhone.trim(),
        email: activeLoginId.includes('@') ? activeLoginId : undefined,
        locality: formData.locality.trim(),
        tournamentName: formData.name.trim(),
        authenticatedAt: new Date().toISOString(),
      };
      saveSession(newSession);

      // Send Welcome Email alert if email is available
      if (activeLoginId.includes('@')) {
        sendHostWelcomeEmail(activeLoginId, organizerName.trim(), clubName.trim(), activeLoginId);
      }
    }

    // 2. Publish Tournament into Supabase (Pending Admin Approval for Organizers)
    let newTournamentId = `tr-${Date.now()}`;
    const isDirectAdmin = existingSession?.role === ('admin' as any);
    const tournamentInsertPayload = {
      name: formData.name.trim(),
      slug: tournamentSlug,
      organizer_id: '0c111111-1111-1111-1111-111111111111',
      locality_id: 'c1111111-1111-1111-1111-111111111111',
      venue_name: formData.venue_name.trim(),
      start_date: formData.start_date,
      end_date: formData.end_date,
      registration_start_date: formData.registration_start_date,
      registration_end_date: formData.registration_end_date,
      format: formData.format,
      match_type: formData.match_type,
      overs: formData.overs,
      ball_type: formData.ball_type,
      entry_fee: formData.entry_fee,
      prize_first: formData.prize_first,
      prize_second: formData.prize_second,
      prize_details: {
        first_prize: formData.prize_first,
        second_prize: formData.prize_second,
        winner_trophy: formData.winner_trophy.trim() || 'Champion Trophy',
        man_of_the_series: formData.man_of_the_series.trim() || 'Trophy + Cash Award',
        organizer_upi_id: formData.organizer_upi_id.trim(),
        organizer_upi_name: formData.organizer_upi_name.trim(),
        organizer_login_id: activeLoginId,
        organizer_name: organizerName.trim() || existingSession?.name || 'Organizer',
        organizer_phone: organizerPhone.trim() || formData.contact_number,
        advance_deposit_fee: Number(formData.advance_deposit_fee) || 0,
        schedule_mode: formData.schedule_mode,
        locality: formData.locality.trim(),
        lbw_rule: formData.lbw_rule,
        free_hit_rule: formData.free_hit_rule,
        box_boundary_rule: formData.box_boundary_rule,
        locality_rule: (formData as any).locality_rule || formData.locality || 'Open',
        allow_team_reentry: formData.allow_team_reentry,
        team_reentry_fee: formData.team_reentry_fee,
        allow_multi_team_player: formData.allow_multi_team_player,
        max_overs_per_bowler: formData.max_overs_per_bowler,
        max_squad_size: formData.max_squad_size,
        last_man_batting: formData.last_man_batting,
        super_over_on_tie: formData.super_over_on_tie,
        approval_state: isDirectAdmin ? 'approved' : 'pending_approval',
        rules_hindi: formData.rules_hindi
          .split('\n')
          .map((r) => r.trim())
          .filter(Boolean),
      },
      rules: formData.rules_english
        .split('\n')
        .map((r) => r.trim())
        .filter(Boolean),
      team_limit: formData.team_limit,
      contact_number: organizerPhone.trim() || formData.contact_number,
      description: formData.description.trim(),
      banner_url: formData.banner_url || '/favicon.svg',
      logo_url: formData.logo_url || '/favicon.svg',
      status: isDirectAdmin ? 'registration_open' : 'draft',
      registered_teams_count: 0,
    };

    try {
      let inserted = false;
      try {
        const apiRes = await fetch('/api/tournaments/manage', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'create', payload: tournamentInsertPayload }),
        });
        if (apiRes.ok) {
          const apiJson = await apiRes.json().catch(() => null);
          if (apiJson?.success && apiJson?.data?.id) {
            newTournamentId = apiJson.data.id;
            inserted = true;
          }
        }
      } catch {
        // Fallback to direct Supabase client
      }

      if (!inserted && isSupabaseConfigured && supabase) {
        const { data, error } = await supabase
          .from('tournaments')
          .insert([tournamentInsertPayload])
          .select('id')
          .single();

        if (data?.id) {
          newTournamentId = data.id;
          inserted = true;
        } else if (error) {
          setFormError(`Database Error: Could not save tournament (${error.message}). Please try again.`);
          setIsSubmitting(false);
          return;
        }
      }
      if (isSupabaseConfigured && !inserted) {
        setFormError('Database Error: Could not save tournament to Supabase. Please check connection and try again.');
        setIsSubmitting(false);
        return;
      }
      if (existingSession) {
        saveSession({ ...existingSession, tournamentName: formData.name.trim() });
      }
    } catch (err: any) {
      console.warn('Supabase insert tournament error:', err);
      if (isSupabaseConfigured) {
        setFormError(err?.message || 'Could not save tournament. Please try again.');
        setIsSubmitting(false);
        return;
      }
    }

    // Send email alert for tournament publication
    if (activeLoginId.includes('@')) {
      sendTournamentPublishedEmail(
        activeLoginId,
        formData.name.trim(),
        formData.venue_name.trim(),
        `${formData.start_date} to ${formData.end_date}`
      );
    }

    // Persist tournament-specific governance rules for system enforcement
    if (typeof window !== 'undefined') {
      const tourneyRules = {
        allow_team_reentry: formData.allow_team_reentry,
        team_reentry_fee: formData.team_reentry_fee,
        allow_multi_team_player: formData.allow_multi_team_player,
        rules_hindi: formData.rules_hindi,
        rules_english: formData.rules_english,
      };
      localStorage.setItem(`cricketmitra_tourney_rules_${tournamentSlug}`, JSON.stringify(tourneyRules));
      localStorage.setItem(`cricketmitra_tourney_rules_${newTournamentId}`, JSON.stringify(tourneyRules));
    }

    setSubmittedReceipt({
      tournamentId: newTournamentId,
      tournamentName: formData.name.trim(),
      tournamentSlug: tournamentSlug,
      organizerName: isNewAccount ? organizerName.trim() : existingSession?.name || 'Organizer',
      organizerLoginId: activeLoginId,
      organizerPassword: isNewAccount ? organizerPassword.trim() : undefined,
    });

    setIsSubmitting(false);
  };

  // SUCCESS RECEIPT SCREEN
  if (submittedReceipt) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="bg-white rounded-3xl border border-emerald-200 shadow-xl overflow-hidden p-6 sm:p-8 text-center space-y-6">
          <div className="w-16 h-16 bg-emerald-100 text-[#16A36A] rounded-full flex items-center justify-center mx-auto shadow-inner">
            <CheckCircle2 size={36} />
          </div>

          <div>
            <span className="bg-emerald-100 text-emerald-800 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider">
              Tournament Published Successfully!
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-[#102D24] mt-3">
              {submittedReceipt.tournamentName}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-lg mx-auto">
              Your tournament is now live on CricketMitra! Other cricket teams can discover and register for your cup immediately.
            </p>
          </div>

          {/* Credentials Card (if new account) */}
          <div className="bg-emerald-950 text-white rounded-2xl p-5 border border-emerald-800 text-left space-y-3">
            <div className="flex items-center gap-2 text-emerald-400 font-black text-xs uppercase tracking-wider">
              <ShieldCheck size={16} />
              <span>Organizer Host Account Active</span>
            </div>
            <p className="text-xs text-emerald-100">
              Sign in at <code className="bg-emerald-900 px-1 py-0.5 rounded text-white font-mono">/login</code> anytime to review team registrations, approve squads, generate ground scorer accounts, and schedule fixtures.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs font-mono">
              <div className="bg-emerald-900/60 p-3 rounded-xl border border-emerald-700/50">
                <span className="text-[10px] text-emerald-300 uppercase block font-bold">Organizer Login ID:</span>
                <span className="font-bold text-white text-sm select-all">{submittedReceipt.organizerLoginId}</span>
              </div>
              {submittedReceipt.organizerPassword && (
                <div className="bg-emerald-900/60 p-3 rounded-xl border border-emerald-700/50">
                  <span className="text-[10px] text-emerald-300 uppercase block font-bold">Password:</span>
                  <span className="font-bold text-white text-sm select-all">{submittedReceipt.organizerPassword}</span>
                </div>
              )}
            </div>
          </div>

          {/* Share Tournament Registration Flyer Card (WhatsApp & Facebook) */}
          <div className="bg-[#F4F7F5] rounded-3xl p-5 border border-slate-200 text-left space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h4 className="font-black text-sm text-[#102D24] flex items-center gap-1.5">
                  <Share2 size={16} className="text-[#16A36A]" />
                  <span>Share Tournament Link & Registration Flyer</span>
                </h4>
                <p className="text-[11px] text-slate-500">
                  Invite local cricket teams & players on WhatsApp and Facebook in 1-click
                </p>
              </div>
            </div>

            {/* Direct Link Box */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={`${typeof window !== 'undefined' ? window.location.origin : 'https://cricketmitra.vercel.app'}/tournament/${submittedReceipt.tournamentSlug}/register`}
                className="flex-1 text-xs px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-mono text-slate-700"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(`${typeof window !== 'undefined' ? window.location.origin : 'https://cricketmitra.vercel.app'}/tournament/${submittedReceipt.tournamentSlug}/register`);
                  setCopiedReceiptLink(true);
                  setTimeout(() => setCopiedReceiptLink(false), 2500);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#102D24] hover:bg-[#16A36A] text-white font-bold text-xs flex items-center gap-1.5 shrink-0 shadow-sm transition-colors"
              >
                {copiedReceiptLink ? <Check size={14} className="text-amber-400" /> : <Copy size={14} />}
                <span>{copiedReceiptLink ? 'Copied!' : 'Copy Link'}</span>
              </button>
            </div>

            {/* 1-Click WhatsApp & Facebook Share Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  const regUrl = `${typeof window !== 'undefined' ? window.location.origin : 'https://cricketmitra.vercel.app'}/tournament/${submittedReceipt.tournamentSlug}/register`;
                  const post = receiptLang === 'hi'
                    ? `🏏 *क्रिकेट टूर्नामेंट रजिस्ट्रेशन शुरू: ${submittedReceipt.tournamentName.toUpperCase()}* 🏏\n\n🏆 प्रथम पुरस्कार: ₹${formData.prize_first} | 🥈 द्वितीय पुरस्कार: ₹${formData.prize_second}\n📍 मैदान: ${formData.venue_name}\n📅 तारीख: ${formData.start_date} से ${formData.end_date}\n💰 टीम एंट्री फीस: ₹${formData.entry_fee}\n\n👉 अपनी टीम का ऑनलाइन रजिस्ट्रेशन यहाँ करें:\n${regUrl}\n\n📞 संपर्क: ${organizerPhone || formData.contact_number}\n\n_क्रिकेटमित्र • आपका क्रिकेट, आपका समुदाय_`
                    : `🏏 *REGISTRATION OPEN: ${submittedReceipt.tournamentName.toUpperCase()}* 🏏\n\n🏆 1st Prize: ₹${formData.prize_first} | 🥈 2nd Prize: ₹${formData.prize_second}\n📍 Ground: ${formData.venue_name}\n📅 Dates: ${formData.start_date} to ${formData.end_date}\n💰 Entry Fee: ₹${formData.entry_fee}\n\n👉 Register your team online here:\n${regUrl}\n\n📞 Host Contact: ${organizerPhone || formData.contact_number}\n\n_Powered by CricketMitra_`;
                  window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(post)}`, '_blank');
                }}
                className="py-3 rounded-2xl bg-[#25D366] hover:bg-[#20bd5a] text-white font-black text-xs flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-95"
              >
                <MessageCircle size={18} className="fill-white" />
                <span>1-Click Share on WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const regUrl = `${typeof window !== 'undefined' ? window.location.origin : 'https://cricketmitra.vercel.app'}/tournament/${submittedReceipt.tournamentSlug}/register`;
                  const post = receiptLang === 'hi'
                    ? `🏏 क्रिकेट टूर्नामेंट रजिस्ट्रेशन शुरू: ${submittedReceipt.tournamentName}! प्रथम पुरस्कार: ₹${formData.prize_first}. अपनी टीम रजिस्टर करें: ${regUrl}`
                    : `🏏 Registration Open for ${submittedReceipt.tournamentName}! Register your team here: ${regUrl}`;
                  window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(regUrl)}&quote=${encodeURIComponent(post)}`, '_blank');
                }}
                className="py-3 rounded-2xl bg-[#1877F2] hover:bg-[#166fe5] text-white font-black text-xs flex items-center justify-center gap-2 shadow-sm transition-transform active:scale-95"
              >
                <svg className="w-4 h-4 fill-white" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
                <span>Share on Facebook</span>
              </button>
            </div>
          </div>

          {/* Host Team Note */}
          <div className="bg-amber-50 rounded-2xl p-4 border border-amber-200 text-left text-xs space-y-1 text-amber-900">
            <div className="flex items-center gap-2 font-black text-amber-950">
              <Trophy size={16} className="text-amber-700 shrink-0" />
              <span>Want to field your own home club team in this tournament?</span>
            </div>
            <p className="text-[11px] text-amber-800 leading-relaxed">
              You can easily register your host team, enter your captain & squad details, and manage Playing XI anytime directly from your <strong>Organizer Dashboard</strong> under the Teams tab.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              href="/dashboard"
              className="flex-1 bg-[#16A36A] hover:bg-emerald-600 text-white font-bold py-3.5 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow"
            >
              <Trophy size={16} />
              <span>Go to Organizer Dashboard →</span>
            </Link>
            <Link
              href={`/tournament/${submittedReceipt.tournamentSlug}`}
              className="flex-1 bg-[#102D24] hover:bg-slate-800 text-white font-bold py-3.5 px-4 rounded-xl text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow"
            >
              <span>View Public Tournament Page</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Back Link */}
      <Link
        href="/tournaments"
        className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#102D24] font-bold"
      >
        <ArrowLeft size={16} />
        <span>Back to Tournaments Directory</span>
      </Link>

      {/* Spotlight Header Banner */}
      <div className="bg-[#102D24] rounded-3xl p-6 sm:p-8 text-white space-y-3 border border-emerald-900 shadow-xl">
        <div className="inline-flex items-center gap-2 bg-[#16A36A] text-white font-black text-xs px-3 py-1 rounded-full uppercase tracking-wider">
          <Sparkles size={14} />
          <span>Host Tournament Console</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
          Launch Your Cricket Tournament
        </h1>
        <p className="text-xs sm:text-sm text-emerald-200 max-w-2xl leading-relaxed">
          Create your Organizer Account or sign in, publish your tournament dates, ground venue, and prizes. Open to all teams and players across regions.
        </p>
      </div>

      {formError && (
        <div className="p-4 bg-red-50 border border-red-300 rounded-2xl flex items-center gap-3 text-red-900 font-bold text-xs sm:text-sm animate-fadeIn">
          <Info size={18} className="text-red-600 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {/* SECTION 1: ORGANIZER ACCOUNT / SIGN IN */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#16A36A] flex items-center justify-center font-black text-sm">
              1
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#102D24]">
                Tournament Organizer Identity
              </h2>
              <p className="text-xs text-slate-500">
                Sign in with an existing organizer account or create a new host account
              </p>
            </div>
          </div>
          {existingSession && (
            <span className="text-[11px] bg-emerald-100 text-emerald-800 font-bold px-2.5 py-1 rounded-full">
              Signed In ✓
            </span>
          )}
        </div>

        {existingSession ? (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div>
              <span className="text-slate-500">Publishing under active host account:</span>
              <div className="font-bold text-[#102D24] text-sm">
                {existingSession.name} ({existingSession.tournamentName || 'Host'})
              </div>
              <div className="text-slate-500 text-[11px]">Login ID: {existingSession.loginId}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                setExistingSession(null);
                setAuthMode('register');
              }}
              className="text-[11px] font-bold text-[#16A36A] hover:underline self-start sm:self-auto"
            >
              Switch to a different account
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Auth Mode Toggle Tabs */}
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl gap-1 text-xs font-bold text-slate-600">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setFormError(null);
                }}
                className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                  authMode === 'register'
                    ? 'bg-white text-[#102D24] shadow-sm font-black'
                    : 'hover:text-[#102D24]'
                }`}
              >
                <UserPlus size={15} />
                <span>Create New Host Account</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setFormError(null);
                }}
                className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                  authMode === 'login'
                    ? 'bg-white text-[#102D24] shadow-sm font-black'
                    : 'hover:text-[#102D24]'
                }`}
              >
                <LogIn size={15} />
                <span>Sign In with Existing Account</span>
              </button>
            </div>

            {/* TAB A: REGISTER NEW HOST ACCOUNT */}
            {authMode === 'register' && (
              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Organizer Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Enter organizer full name"
                      value={organizerName}
                      onChange={(e) => setOrganizerName(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Cricket Club / Organizing Committee *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Enter club or association name"
                      value={clubName}
                      onChange={(e) => setClubName(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      WhatsApp Mobile Number *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="Enter 10-digit mobile number"
                      value={organizerPhone}
                      onChange={(e) => setOrganizerPhone(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Organizer Email ID *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Enter email or mobile number"
                      value={organizerLoginId}
                      onChange={(e) => setOrganizerLoginId(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Account Password * (Min 6 chars)
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        placeholder="Create a password"
                        value={organizerPassword}
                        onChange={(e) => setOrganizerPassword(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-start-3">
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Confirm Password *
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Repeat password"
                      value={confirmOrganizerPassword}
                      onChange={(e) => setConfirmOrganizerPassword(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB B: SIGN IN WITH EXISTING ACCOUNT */}
            {authMode === 'login' && (
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Organizer Email ID *
                    </label>
                    <input
                      type="text"
                      placeholder="Enter registered Email ID or Mobile"
                      value={loginInputId}
                      onChange={(e) => setLoginInputId(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                      Password *
                    </label>
                    <input
                      type="password"
                      placeholder="Enter password"
                      value={loginInputPassword}
                      onChange={(e) => setLoginInputPassword(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <Link href="/forgot-password" className="text-xs text-[#16A36A] font-bold hover:underline">
                    Forgot Password?
                  </Link>

                  <button
                    type="button"
                    disabled={isAuthenticating}
                    onClick={handleQuickSignIn}
                    className="bg-[#102D24] hover:bg-[#16A36A] disabled:opacity-50 text-white font-black py-2.5 px-5 rounded-xl text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    {isAuthenticating ? <span>Signing In...</span> : <span>Sign In & Continue →</span>}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* SECTION 2: TOURNAMENT DETAILS & GROUND RULES (NO LOCALITY RESTRICTIONS) */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#16A36A] flex items-center justify-center font-black text-sm">
              2
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#102D24]">
                Tournament Profile, Dates & Prizes
              </h2>
              <p className="text-xs text-slate-500">
                Official tournament name, match overs, prizes, and ground rules
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Tournament Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="Enter official tournament title"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-[#102D24] focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Location / City / Block *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter city or district"
                  value={formData.locality}
                  onChange={(e) => setFormData({ ...formData, locality: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Venue / Ground Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter stadium or ground name"
                  value={formData.venue_name}
                  onChange={(e) => setFormData({ ...formData, venue_name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Tournament Start Date *
                </label>
                <input
                  type="date"
                  required
                  value={formData.start_date}
                  onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Tournament Grand Finale Date *
                </label>
                <input
                  type="date"
                  required
                  value={formData.end_date}
                  onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>
            </div>

            {/* Match Format & Ball */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Format
                </label>
                <select
                  value={formData.format}
                  onChange={(e) => setFormData({ ...formData, format: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold bg-white"
                >
                  <option value="group_knockout">Group Stage + Knockout</option>
                  <option value="league">League (Points Table)</option>
                  <option value="knockout">Pure Knockout</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Match Type & Overs
                </label>
                <select
                  value={formData.match_type}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      match_type: e.target.value,
                      overs: e.target.value === 'T10' ? 10 : 20,
                    })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold bg-white"
                >
                  <option value="T20">T20 (20 Overs)</option>
                  <option value="T10">T10 (10 Overs)</option>
                  <option value="CUSTOM">Custom Overs</option>
                </select>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[
                    {
                      label: 'T10 Tennis Gully',
                      match_type: 'T10',
                      overs: 10,
                      ball_type: 'green_tennis',
    schedule_mode: 'day_only',
                      lbw_rule: 'No (Tennis Standard)',
                    },
                    {
                      label: 'T12 Box Cricket',
                      match_type: 'CUSTOM',
                      overs: 12,
                      ball_type: 'soft_tennis',
                      lbw_rule: 'No (Box Rules)',
                    },
                    {
                      label: 'T20 Leather Official',
                      match_type: 'T20',
                      overs: 20,
                      ball_type: 'leather',
                      lbw_rule: 'Yes (ICC Standard)',
                    },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          match_type: preset.match_type,
                          overs: preset.overs,
                          ball_type: preset.ball_type,
                          lbw_rule: preset.lbw_rule,
                        }))
                      }
                      className="text-[10px] font-black px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Ball Type
                </label>
                <select
                  value={formData.ball_type}
                  onChange={(e) => setFormData({ ...formData, ball_type: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold bg-white"
                >
                  <option value="green_tennis">Green Tennis Ball (Heavy)</option>
                  <option value="red_tennis">Red Tennis Ball</option>
                  <option value="leather">Leather Season Ball</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Tournament Timing &amp; Schedule Mode
                </label>
                <select
                  value={(formData as any).schedule_mode || 'day_only'}
                  onChange={(e) => setFormData({ ...formData, schedule_mode: e.target.value } as any)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold bg-white"
                >
                  <option value="day_only">Day Matches (Morning / Afternoon)</option>
                  <option value="day_night">Day-Night (D/N Under Lights)</option>
                  <option value="night_floodlight">Night / Floodlight Tournament</option>
                  <option value="multi_day_daily">Multi-Day Daily League (Consecutive Days)</option>
                </select>
              </div>
            </div>

            {/* Fees & Prizes */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Team Entry Fee (₹) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="Enter entry fee (₹)"
                  value={formData.entry_fee || ''}
                  onChange={(e) => setFormData({ ...formData, entry_fee: Number(e.target.value) || 0 })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-[#102D24] focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  1st Prize / Champion (₹) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="Enter 1st prize (₹)"
                  value={formData.prize_first || ''}
                  onChange={(e) => setFormData({ ...formData, prize_first: Number(e.target.value) || 0 })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-[#F4B942] bg-emerald-950 focus:outline-none placeholder:text-emerald-200/50"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Runner-Up Prize (₹) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  placeholder="Enter runner-up prize (₹)"
                  value={formData.prize_second || ''}
                  onChange={(e) => setFormData({ ...formData, prize_second: Number(e.target.value) || 0 })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Winner Trophy
                </label>
                <input
                  type="text"
                  placeholder="e.g. Gold Champion Trophy + Medals"
                  value={formData.winner_trophy}
                  onChange={(e) => setFormData({ ...formData, winner_trophy: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Man of the Series Award
                </label>
                <input
                  type="text"
                  placeholder="e.g. Bike / LED TV / Trophy + Cash"
                  value={formData.man_of_the_series}
                  onChange={(e) => setFormData({ ...formData, man_of_the_series: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>
            </div>

            {/* Entry Fee Payment Requirement Rule (Mandatory Advance vs Optional / Pay on Ground) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F4F7F5] p-4 rounded-2xl border border-slate-200">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Entry Fee Payment Rule
                </label>
                <select
                  value={formData.advance_deposit_fee > 0 ? 'mandatory' : 'optional'}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      advance_deposit_fee: e.target.value === 'mandatory' ? Math.max(500, Math.round(formData.entry_fee / 2)) : 0,
                    })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-bold bg-white"
                >
                  <option value="mandatory">Mandatory Minimum Advance (UPI Required)</option>
                  <option value="optional">Optional / Pay on Ground Allowed</option>
                </select>
              </div>
              {formData.advance_deposit_fee > 0 && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Minimum Advance Required (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={formData.entry_fee}
                    value={formData.advance_deposit_fee}
                    onChange={(e) => setFormData({ ...formData, advance_deposit_fee: Number(e.target.value) })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-[#102D24] bg-white"
                  />
                </div>
              )}
            </div>

            {/* UPI Payment for Teams & Free Hit */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Organizer UPI ID (For Team Entry Fee) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter your UPI ID (e.g. name@upi)"
                  value={formData.organizer_upi_id}
                  onChange={(e) => setFormData({ ...formData, organizer_upi_id: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
                {formData.organizer_upi_id.trim() && (
                  <div className="mt-2 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=96x96&data=${encodeURIComponent(
                        `upi://pay?pa=${formData.organizer_upi_id.trim()}&pn=${encodeURIComponent(
                          formData.name || 'CricketMitra Host'
                        )}&am=${
                          Number(formData.advance_deposit_fee) > 0
                            ? Number(formData.advance_deposit_fee)
                            : Number(formData.entry_fee) || 0
                        }&cu=INR`
                      )}`}
                      alt="Host UPI QR Preview"
                      className="w-16 h-16 rounded-lg border border-emerald-200 bg-white p-1"
                    />
                    <div className="text-[11px] text-emerald-900 space-y-0.5">
                      <div className="font-black">✓ Live Host UPI QR Ready</div>
                      <div>UPI: <span className="font-mono font-bold">{formData.organizer_upi_id.trim()}</span></div>
                      <div className="text-emerald-700">
                        Captains will scan this QR &amp; enter 12-digit UTR to join.
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Free Hit on No-Ball
                </label>
                <select
                  value={formData.free_hit_rule}
                  onChange={(e) => setFormData({ ...formData, free_hit_rule: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold bg-white"
                >
                  <option value="Yes (All No-Balls)">Yes (All No-Balls)</option>
                  <option value="Yes (Only Front Foot Overstep)">Yes (Only Front Foot Overstep)</option>
                  <option value="No Free Hit">No Free Hit</option>
                </select>
              </div>
            </div>

            {/* Tournament Match Rules (Separate English Default & Hindi Tabs) */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase">
                    Tournament Match Rules &amp; Guidelines
                  </label>
                  <p className="text-[11px] text-slate-500">
                    Customize all rules in English (default) and Hindi in separate tabs.
                  </p>
                </div>
                <div className="flex items-center bg-white p-0.5 rounded-xl border border-slate-300 text-xs font-bold shrink-0">
                  <button
                    type="button"
                    onClick={() => setRulesLanguageTab('en')}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      rulesLanguageTab === 'en'
                        ? 'bg-[#102D24] text-white shadow-xs font-black'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    English Rules
                  </button>
                  <button
                    type="button"
                    onClick={() => setRulesLanguageTab('hi')}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                      rulesLanguageTab === 'hi'
                        ? 'bg-[#16A36A] text-white shadow-xs font-black'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Hindi Rules
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Max Ov/Bowler</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={formData.max_overs_per_bowler}
                    onChange={(e) => setFormData({ ...formData, max_overs_per_bowler: Number(e.target.value) || 2 })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Max Squad Size</label>
                  <input
                    type="number"
                    min={11}
                    max={25}
                    value={formData.max_squad_size}
                    onChange={(e) => setFormData({ ...formData, max_squad_size: Number(e.target.value) || 15 })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Last-Man Batting</label>
                  <select
                    value={formData.last_man_batting ? 'yes' : 'no'}
                    onChange={(e) => setFormData({ ...formData, last_man_batting: e.target.value === 'yes' })}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                  >
                    <option value="no">Not Allowed</option>
                    <option value="yes">Allowed</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Super Over on Tie</label>
                  <select
                    value={formData.super_over_on_tie ? 'yes' : 'no'}
                    onChange={(e) => setFormData({ ...formData, super_over_on_tie: e.target.value === 'yes' })}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                  >
                    <option value="yes">Yes (Super Over)</option>
                    <option value="no">No (Share Points)</option>
                  </select>
                </div>
              </div>

              {/* 1-Tap Pre-Written Rules Checklist (No Manual Typing Needed) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                  <span>Tick rules to apply ({selectedRuleIds.length} active):</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const allIds = PRESET_RULES_CATALOG.map((r) => r.id);
                        setSelectedRuleIds(allIds);
                        syncChecklistToFormData(allIds, extraCustomRule);
                      }}
                      className="text-[#16A36A] hover:underline cursor-pointer"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const defIds = PRESET_RULES_CATALOG.filter((r) => r.defaultOn).map((r) => r.id);
                        setSelectedRuleIds(defIds);
                        syncChecklistToFormData(defIds, extraCustomRule);
                      }}
                      className="text-slate-500 hover:underline cursor-pointer"
                    >
                      Reset Default
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-1">
                  {PRESET_RULES_CATALOG.map((rule, idx) => {
                    const checked = selectedRuleIds.includes(rule.id);
                    return (
                      <label
                        key={rule.id}
                        className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'bg-emerald-50/90 border-emerald-300 text-[#102D24]'
                            : 'bg-white border-slate-200 text-slate-500'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const nextIds = checked
                              ? selectedRuleIds.filter((id) => id !== rule.id)
                              : [...selectedRuleIds, rule.id];
                            setSelectedRuleIds(nextIds);
                            syncChecklistToFormData(nextIds, extraCustomRule);
                          }}
                          className="mt-0.5 w-4 h-4 rounded text-[#16A36A] focus:ring-[#16A36A]"
                        />
                        <div className="flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-black leading-snug">
                              {idx + 1}. {rule.en}
                            </span>
                            <span
                              className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-black ${
                                checked ? 'bg-[#16A36A] text-white' : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {checked ? 'Yes' : 'No'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 leading-snug font-medium">
                            {rule.hi}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={extraCustomRule}
                  onChange={(e) => {
                    const val = e.target.value;
                    setExtraCustomRule(val);
                    syncChecklistToFormData(selectedRuleIds, val);
                  }}
                  placeholder="Optional: Add 1 extra custom rule line (auto-included if filled)..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#16A36A]"
                />
              </div>
            </div>

            {/* Special Governance Rules Enforced by System */}
            <div className="bg-[#F4F7F5] p-4 rounded-2xl border border-slate-200 space-y-4">
              <div className="border-b border-slate-200 pb-2">
                <h4 className="text-xs font-black text-[#102D24] uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldCheck size={15} className="text-[#16A36A]" />
                  <span>Tournament Rule Enforcement (System-Enforced)</span>
                </h4>
                <p className="text-[11px] text-slate-500">
                  These rules are automatically enforced by the platform during team registration and match play.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 1. Defeated Team Re-Entry */}
                <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-2">
                  <label className="block text-xs font-black text-slate-800">
                    1. Defeated Team Re-Entry Allowed?
                  </label>
                  <select
                    value={formData.allow_team_reentry ? 'yes' : 'no'}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        allow_team_reentry: e.target.value === 'yes',
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                  >
                    <option value="no">No (Strict Knockout — Eliminated teams cannot re-enter)</option>
                    <option value="yes">Yes (Organizer permits defeated team re-entry)</option>
                  </select>
                  {formData.allow_team_reentry && (
                    <div className="pt-1">
                      <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                        Re-Entry Fee (₹)
                      </label>
                      <input
                        type="number"
                        value={formData.team_reentry_fee}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            team_reentry_fee: Number(e.target.value),
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold"
                        placeholder="1000"
                      />
                    </div>
                  )}
                  <p className="text-[10px] text-slate-400">
                    Agar &apos;No&apos; hai to harne ke baad koi bhi team dobara register nahi kar payegi.
                  </p>
                </div>

                {/* 2. Multi-Team Player Rule */}
                <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-2">
                  <label className="block text-xs font-black text-slate-800">
                    2. Multi-Team Player Rule (एक ही टूर्नामेंट में 2 टीम से खेलना)?
                  </label>
                  <select
                    value={formData.allow_multi_team_player ? 'yes' : 'no'}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        allow_multi_team_player: e.target.value === 'yes',
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                  >
                    <option value="no">Disallow (1 Player = 1 Team only - Fair Play Rule)</option>
                    <option value="yes">Allow (खिलाड़ी दूसरी टीम से भी खेल सकता है)</option>
                  </select>
                  <p className="text-[10px] text-slate-400">
                    Disallow hone par agar koi player pehle se kisi aur team ke squad mein hai to system usko doosri team mein lene se mana karega. Ek khiladi multiple alag tournaments mein hamesha khel sakta hai.
                  </p>
                </div>
              </div>
            </div>

            {/* Banner photo */}
            <div>
              <ImageUpload
                label="Tournament Banner / Poster Photo"
                value={formData.banner_url}
                onChange={(url) => setFormData({ ...formData, banner_url: url })}
                folder="tournaments"
                aspectRatio="banner"
                placeholderText="Upload Tournament Poster or Ground Photo"
                helperText="Banner photo shown on the tournament profile and fixtures"
              />
            </div>
          </div>
        </div>

        {/* SUBMIT BUTTON */}
        <div className="pt-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-[#16A36A] hover:bg-emerald-600 active:scale-[0.99] disabled:opacity-50 text-white font-black py-4 px-6 rounded-2xl text-base shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting ? (
              <span>Publishing Tournament...</span>
            ) : (
              <>
                <CheckCircle2 size={20} />
                <span>Publish Tournament Now</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
