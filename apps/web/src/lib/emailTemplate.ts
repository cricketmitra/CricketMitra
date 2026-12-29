import { getSiteUrl, getSupportEmail } from './siteConfig';

/**
 * CricketMitra – Branded, responsive transactional email templates.
 *
 * Each of the 24 templates renders safe HTML + plain text. All dynamic values
 * are escaped, action URLs are restricted to http(s) or same-site paths, and
 * subjects are stripped of CR/LF. Preview/test endpoints render these locally
 * without contacting the email provider.
 */

export type EmailTemplateId =
  | 'welcome'
  | 'email_verification'
  | 'password_reset'
  | 'security_alert'
  | 'organizer_approved'
  | 'organizer_rejected'
  | 'tournament_published'
  | 'tournament_updated'
  | 'registration_received'
  | 'registration_approved'
  | 'registration_rejected'
  | 'payment_received'
  | 'payment_approved'
  | 'payment_rejected'
  | 'match_scheduled'
  | 'match_reminder'
  | 'match_rescheduled'
  | 'scorer_assigned'
  | 'captain_assigned'
  | 'match_started'
  | 'match_completed'
  | 'result_published'
  | 'tournament_completed'
  | 'announcement';

export interface RenderedEmail {
  id: EmailTemplateId;
  name: string;
  category: string;
  subject: string;
  title: string;
  html: string;
  text: string;
  actionUrl: string;
  actionLabel: string;
}

type TemplateData = Record<string, string | number | boolean | undefined | null>;

interface TemplateDefinition {
  id: EmailTemplateId;
  name: string;
  category: 'account' | 'organizer' | 'tournament' | 'registration' | 'payment' | 'match' | 'result' | 'general';
  description: string;
  requiredFields: string[];
  actionPath: string;
  actionLabel: string;
  build: (data: TemplateData) => { subject: string; title: string; lines: string[] };
}

const MAX_SUBJECT = 180;

export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanLine(input: unknown, fallback = ''): string {
  return String(input ?? fallback)
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, 150);
}

function cleanText(input: unknown, fallback = ''): string {
  return String(input ?? fallback).trim().slice(0, 2000);
}

function cleanSubject(input: string): string {
  return input.replace(/[\r\n]+/g, ' ').trim().slice(0, MAX_SUBJECT);
}

function value(data: TemplateData, key: string, fallback = ''): string {
  const raw = data[key];
  if (raw === undefined || raw === null || raw === '') return fallback;
  return cleanLine(raw, fallback);
}

function longValue(data: TemplateData, key: string, fallback = ''): string {
  const raw = data[key];
  if (raw === undefined || raw === null || raw === '') return fallback;
  return cleanText(raw, fallback);
}

function resolveActionUrl(rawPath: string): string {
  const siteUrl = getSiteUrl().replace(/\/+$/, '');
  const candidate = String(rawPath || '').trim();
  if (!candidate) return siteUrl;
  if (/^https?:\/\//i.test(candidate)) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString();
    } catch {
      return siteUrl;
    }
  }
  if (candidate.startsWith('/') && !candidate.startsWith('//') && !/[\r\n\\]/.test(candidate)) {
    return `${siteUrl}${candidate}`;
  }
  return siteUrl;
}

export const EMAIL_TEMPLATE_DEFINITIONS: ReadonlyArray<TemplateDefinition> = [
  {
    id: 'welcome',
    name: 'Welcome',
    category: 'account',
    description: 'Welcomes a newly registered CricketMitra user and explains their role.',
    requiredFields: ['name'],
    actionPath: '/download',
    actionLabel: 'Open CricketMitra',
    build: (data) => ({
      subject: 'Welcome to CricketMitra',
      title: `Welcome, ${value(data, 'name', 'Cricket Fan')}!`,
      lines: [
        `Hello ${value(data, 'name', 'Cricket Fan')},`,
        `Your CricketMitra account is ready${value(data, 'role') ? ` as ${value(data, 'role')}` : ''}. Follow live scores, discover local tournaments and manage your cricket activity from the Android app.`,
        'Play fair. Play true.',
      ],
    }),
  },
  {
    id: 'email_verification',
    name: 'Email Verification',
    category: 'account',
    description: 'Verification code for confirming an email address.',
    requiredFields: ['code'],
    actionPath: '/notifications/consent',
    actionLabel: 'Review Notification Settings',
    build: (data) => ({
      subject: 'Verify your CricketMitra email',
      title: 'Verify Your Email Address',
      lines: [
        `Hello ${value(data, 'name', 'Member')},`,
        `Use this verification code to confirm your CricketMitra email address: ${value(data, 'code', value(data, 'otp', '------'))}`,
        'This code expires in 10 minutes. Never share it with anyone, including someone claiming to be CricketMitra support.',
      ],
    }),
  },
  {
    id: 'password_reset',
    name: 'Password Reset',
    category: 'account',
    description: 'One-time password reset code; never contains a password.',
    requiredFields: ['code'],
    actionPath: '/login',
    actionLabel: 'Reset Password in App',
    build: (data) => ({
      subject: 'CricketMitra password reset code',
      title: 'Password Reset Request',
      lines: [
        `Hello ${value(data, 'name', 'Member')},`,
        `Your one-time password reset code is: ${value(data, 'code', '------')}`,
        'The code expires in 10 minutes. If you did not request a password reset, ignore this email and consider changing your password.',
      ],
    }),
  },
  {
    id: 'security_alert',
    name: 'Security Alert',
    category: 'account',
    description: 'Notifies a user about a sensitive account or session change.',
    requiredFields: ['event'],
    actionPath: '/privacy-policy',
    actionLabel: 'Review Security Guidance',
    build: (data) => ({
      subject: `CricketMitra security alert: ${value(data, 'event', 'account activity')}`,
      title: 'Security Alert',
      lines: [
        `Hello ${value(data, 'name', 'Member')},`,
        `We detected an important security event: ${value(data, 'event', 'account activity')}.`,
        `When: ${value(data, 'when', new Date().toISOString())}`,
        'If this was not you, contact CricketMitra support immediately and change your password from a trusted device.',
      ],
    }),
  },
  {
    id: 'organizer_approved',
    name: 'Organizer Approved',
    category: 'organizer',
    description: 'Notifies an organizer that their host account or tournament hosting access was approved.',
    requiredFields: ['name'],
    actionPath: '/download',
    actionLabel: 'Open Organizer App',
    build: (data) => ({
      subject: 'CricketMitra organizer access approved',
      title: 'Organizer Access Approved',
      lines: [
        `Hello ${value(data, 'name', 'Organizer')},`,
        `Your CricketMitra organizer access${value(data, 'clubName') ? ` for ${value(data, 'clubName')}` : ''} is approved.`,
        'You can now host tournaments, schedule fixtures, review team registrations and assign ground scorers in the CricketMitra Android app.',
      ],
    }),
  },
  {
    id: 'organizer_rejected',
    name: 'Organizer Rejected',
    category: 'organizer',
    description: 'Notifies an organizer application decision with a safe reason.',
    requiredFields: ['name'],
    actionPath: '/contact',
    actionLabel: 'Contact Support',
    build: (data) => ({
      subject: 'CricketMitra organizer application update',
      title: 'Organizer Application Update',
      lines: [
        `Hello ${value(data, 'name', 'Organizer')},`,
        'Your CricketMitra organizer application was not approved at this time.',
        `Reason: ${value(data, 'reason', 'Additional verification is required.')}`,
        'You may contact the CricketMitra team for clarification or re-apply after resolving the reason above.',
      ],
    }),
  },
  {
    id: 'tournament_published',
    name: 'Tournament Published',
    category: 'tournament',
    description: 'Announces that a tournament is publicly visible.',
    requiredFields: ['tournamentName'],
    actionPath: '/tournaments',
    actionLabel: 'View Tournament',
    build: (data) => ({
      subject: `Tournament published: ${value(data, 'tournamentName', 'CricketMitra Tournament')}`,
      title: 'Tournament Published',
      lines: [
        `Hello ${value(data, 'name', 'Organizer')},`,
        `${value(data, 'tournamentName', 'Your tournament')} is now published on CricketMitra.`,
        `Venue: ${value(data, 'venue', 'To be confirmed')}. Dates: ${value(data, 'dates', 'See tournament page')}.`,
        'Teams can now discover the event and submit registrations according to the tournament rules.',
      ],
    }),
  },
  {
    id: 'tournament_updated',
    name: 'Tournament Updated',
    category: 'tournament',
    description: 'Notifies participants about an official tournament update.',
    requiredFields: ['tournamentName'],
    actionPath: '/tournaments',
    actionLabel: 'View Updated Details',
    build: (data) => ({
      subject: `Tournament update: ${value(data, 'tournamentName', 'CricketMitra Tournament')}`,
      title: 'Tournament Details Updated',
      lines: [
        `Hello ${value(data, 'name', 'Participant')},`,
        `${value(data, 'tournamentName', 'A tournament you follow')} has an official update.`,
        `Update: ${longValue(data, 'summary', 'Tournament details were updated by the organizer.')}`,
        'Please review the latest schedule, rules and venue details before travelling.',
      ],
    }),
  },
  {
    id: 'registration_received',
    name: 'Registration Received',
    category: 'registration',
    description: 'Confirms that a team registration was received and is pending review.',
    requiredFields: ['teamName', 'tournamentName'],
    actionPath: '/tournaments',
    actionLabel: 'View Registration Status',
    build: (data) => ({
      subject: `Registration received: ${value(data, 'teamName', 'Team')}`,
      title: 'Team Registration Received',
      lines: [
        `Hello ${value(data, 'name', 'Captain')},`,
        `We received the registration for ${value(data, 'teamName', 'your team')} in ${value(data, 'tournamentName', 'the tournament')}.`,
        'The organizer will verify squad details and payment before confirming your spot. You will receive another notification after review.',
      ],
    }),
  },
  {
    id: 'registration_approved',
    name: 'Registration Approved',
    category: 'registration',
    description: 'Confirms that a team registration has been approved.',
    requiredFields: ['teamName', 'tournamentName'],
    actionPath: '/tournaments',
    actionLabel: 'Open Tournament',
    build: (data) => ({
      subject: `Registration approved: ${value(data, 'teamName', 'Team')}`,
      title: 'Registration Approved',
      lines: [
        `Hello ${value(data, 'name', 'Captain')},`,
        `${value(data, 'teamName', 'Your team')} has been approved for ${value(data, 'tournamentName', 'the tournament')}.`,
        'Manage your squad, captain, vice-captain and Playing XI in the CricketMitra Android app.',
        'Good luck in the tournament!',
      ],
    }),
  },
  {
    id: 'registration_rejected',
    name: 'Registration Rejected',
    category: 'registration',
    description: 'Notifies a captain that a team registration was not approved.',
    requiredFields: ['teamName', 'tournamentName'],
    actionPath: '/contact',
    actionLabel: 'Contact Organizer',
    build: (data) => ({
      subject: `Registration update: ${value(data, 'teamName', 'Team')}`,
      title: 'Registration Not Approved',
      lines: [
        `Hello ${value(data, 'name', 'Captain')},`,
        `The registration for ${value(data, 'teamName', 'your team')} in ${value(data, 'tournamentName', 'the tournament')} was not approved.`,
        `Reason: ${value(data, 'reason', 'Incomplete squad or payment details.')}`,
        'Contact the tournament organizer if you need clarification or wish to re-submit corrected details.',
      ],
    }),
  },
  {
    id: 'payment_received',
    name: 'Payment Received',
    category: 'payment',
    description: 'Confirms that a payment reference was received and is pending verification.',
    requiredFields: ['amount', 'reference'],
    actionPath: '/tournaments',
    actionLabel: 'View Payment Status',
    build: (data) => ({
      subject: `Payment received for ${value(data, 'teamName', 'your registration')}`,
      title: 'Payment Details Received',
      lines: [
        `Hello ${value(data, 'name', 'Captain')},`,
        `We received payment details of ${value(data, 'amount', 'the applicable fee')} with reference ${value(data, 'reference', 'pending')}.`,
        `For: ${value(data, 'tournamentName', 'Tournament registration')}.`,
        'Verification is pending. No amount is treated as confirmed until the organizer approves it.',
      ],
    }),
  },
  {
    id: 'payment_approved',
    name: 'Payment Approved',
    category: 'payment',
    description: 'Confirms organizer verification of a tournament payment.',
    requiredFields: ['amount'],
    actionPath: '/tournaments',
    actionLabel: 'View Tournament',
    build: (data) => ({
      subject: `Payment approved: ${value(data, 'tournamentName', 'CricketMitra Tournament')}`,
      title: 'Payment Approved',
      lines: [
        `Hello ${value(data, 'name', 'Captain')},`,
        `Your payment of ${value(data, 'amount', 'the entry fee')}${value(data, 'reference') ? ` (reference ${value(data, 'reference')})` : ''} has been verified for ${value(data, 'tournamentName', 'the tournament')}.`,
        'Keep this email for your records. Your registration status is shown in the CricketMitra app.',
      ],
    }),
  },
  {
    id: 'payment_rejected',
    name: 'Payment Rejected',
    category: 'payment',
    description: 'Informs a captain that a payment could not be verified.',
    requiredFields: ['tournamentName'],
    actionPath: '/contact',
    actionLabel: 'Resolve Payment Issue',
    build: (data) => ({
      subject: `Payment verification issue: ${value(data, 'tournamentName', 'CricketMitra Tournament')}`,
      title: 'Payment Not Verified',
      lines: [
        `Hello ${value(data, 'name', 'Captain')},`,
        `We could not verify the payment${value(data, 'reference') ? ` with reference ${value(data, 'reference')}` : ''} for ${value(data, 'tournamentName', 'the tournament')}.`,
        `Reason: ${value(data, 'reason', 'The payment reference or amount did not match.')}`,
        'Please contact the organizer with your valid payment proof. Do not send passwords or OTPs to anyone.',
      ],
    }),
  },
  {
    id: 'match_scheduled',
    name: 'Match Scheduled',
    category: 'match',
    description: 'Notifies teams about a newly scheduled fixture.',
    requiredFields: ['teamA', 'teamB', 'matchDate'],
    actionPath: '/matches',
    actionLabel: 'View Fixture',
    build: (data) => ({
      subject: `Fixture scheduled: ${value(data, 'teamA', 'Team A')} vs ${value(data, 'teamB', 'Team B')}`,
      title: 'Match Scheduled',
      lines: [
        `Hello ${value(data, 'name', 'Participant')},`,
        `${value(data, 'teamA', 'Team A')} will play ${value(data, 'teamB', 'Team B')}${value(data, 'tournamentName') ? ` in ${value(data, 'tournamentName')}` : ''}.`,
        `When: ${value(data, 'matchDate', 'See fixture page')}`,
        `Venue: ${value(data, 'venue', 'To be confirmed')}.`,
      ],
    }),
  },
  {
    id: 'match_reminder',
    name: 'Match Reminder',
    category: 'match',
    description: 'Single concise reminder before a scheduled match.',
    requiredFields: ['teamA', 'teamB', 'matchDate'],
    actionPath: '/matches',
    actionLabel: 'Open Match Details',
    build: (data) => ({
      subject: `Match reminder: ${value(data, 'teamA', 'Team A')} vs ${value(data, 'teamB', 'Team B')}`,
      title: 'Match Starting Soon',
      lines: [
        `Hello ${value(data, 'name', 'Participant')},`,
        `Reminder: ${value(data, 'teamA', 'Team A')} vs ${value(data, 'teamB', 'Team B')} is scheduled for ${value(data, 'matchDate', 'the upcoming slot')}.`,
        `Venue: ${value(data, 'venue', 'To be confirmed')}.`,
        'Please reach the ground early with your squad and confirm the physical coin toss with the assigned scorer.',
      ],
    }),
  },
  {
    id: 'match_rescheduled',
    name: 'Match Rescheduled',
    category: 'match',
    description: 'Notifies participants when a match date, time or venue changes.',
    requiredFields: ['teamA', 'teamB', 'matchDate'],
    actionPath: '/matches',
    actionLabel: 'View Updated Match',
    build: (data) => ({
      subject: `Match rescheduled: ${value(data, 'teamA', 'Team A')} vs ${value(data, 'teamB', 'Team B')}`,
      title: 'Match Rescheduled',
      lines: [
        `Hello ${value(data, 'name', 'Participant')},`,
        `${value(data, 'teamA', 'Team A')} vs ${value(data, 'teamB', 'Team B')} has been rescheduled.`,
        `New schedule: ${value(data, 'matchDate', 'See fixture page')}`,
        `Venue: ${value(data, 'venue', 'To be confirmed')}.`,
        `Reason: ${value(data, 'reason', 'Official schedule update.')}`,
      ],
    }),
  },
  {
    id: 'scorer_assigned',
    name: 'Scorer Assigned',
    category: 'match',
    description: 'Notifies a ground scorer of their match assignment.',
    requiredFields: ['match'],
    actionPath: '/download',
    actionLabel: 'Open Scorer App',
    build: (data) => ({
      subject: `Scorer assignment: ${value(data, 'match', 'CricketMitra match')}`,
      title: 'Match Scorer Assignment',
      lines: [
        `Hello ${value(data, 'name', 'Scorer')},`,
        `You are assigned to score ${value(data, 'match', 'a CricketMitra match')}.`,
        `When: ${value(data, 'matchDate', 'See match details')}. Venue: ${value(data, 'venue', 'To be confirmed')}.`,
        'Only physically observed toss results may be recorded. Scoring stays locked until the manual toss is saved in the app.',
      ],
    }),
  },
  {
    id: 'captain_assigned',
    name: 'Captain Assigned',
    category: 'match',
    description: 'Confirms team captain/manager access and squad responsibilities.',
    requiredFields: ['teamName'],
    actionPath: '/download',
    actionLabel: 'Open Team Dashboard',
    build: (data) => ({
      subject: `You are captain of ${value(data, 'teamName', 'your team')}`,
      title: 'Team Captain Assignment',
      lines: [
        `Hello ${value(data, 'name', 'Captain')},`,
        `You have been assigned as captain/manager of ${value(data, 'teamName', 'your team')}.`,
        'From the CricketMitra Android app you can maintain your squad, select the Playing XI and follow your team fixtures and points table. You can only manage teams assigned to your account.',
      ],
    }),
  },
  {
    id: 'match_started',
    name: 'Match Started',
    category: 'match',
    description: 'Notifies followers once a match goes live after toss.',
    requiredFields: ['teamA', 'teamB'],
    actionPath: '/live',
    actionLabel: 'Watch Live Match',
    build: (data) => ({
      subject: `Live now: ${value(data, 'teamA', 'Team A')} vs ${value(data, 'teamB', 'Team B')}`,
      title: 'Match Started',
      lines: [
        `Hello ${value(data, 'name', 'Cricket Fan')},`,
        `${value(data, 'teamA', 'Team A')} vs ${value(data, 'teamB', 'Team B')} is now live${value(data, 'tournamentName') ? ` in ${value(data, 'tournamentName')}` : ''}.`,
        'Follow the scorecard and ball-by-ball updates in the CricketMitra app or on the public match page.',
      ],
    }),
  },
  {
    id: 'match_completed',
    name: 'Match Completed',
    category: 'result',
    description: 'Notifies participants that a match result is recorded.',
    requiredFields: ['teamA', 'teamB', 'result'],
    actionPath: '/matches',
    actionLabel: 'View Match Result',
    build: (data) => ({
      subject: `Match completed: ${value(data, 'teamA', 'Team A')} vs ${value(data, 'teamB', 'Team B')}`,
      title: 'Match Completed',
      lines: [
        `Hello ${value(data, 'name', 'Participant')},`,
        `${value(data, 'teamA', 'Team A')} vs ${value(data, 'teamB', 'Team B')} has been completed.`,
        `Result: ${value(data, 'result', 'See match scorecard')}.`,
        'Open the match page for the full scorecard and updated standings.',
      ],
    }),
  },
  {
    id: 'result_published',
    name: 'Result Published',
    category: 'result',
    description: 'Announces that an official result was published.',
    requiredFields: ['result'],
    actionPath: '/matches',
    actionLabel: 'View Official Result',
    build: (data) => ({
      subject: `Official result published: ${value(data, 'match', 'CricketMitra Match')}`,
      title: 'Official Result Published',
      lines: [
        `Hello ${value(data, 'name', 'Cricket Fan')},`,
        `The official result for ${value(data, 'match', 'the match')} is now published.`,
        `Result: ${value(data, 'result', 'See match page')}.`,
        'Scores and standings are finalized from the recorded match data.',
      ],
    }),
  },
  {
    id: 'tournament_completed',
    name: 'Tournament Completed',
    category: 'tournament',
    description: 'Celebrates tournament completion and summarizes the outcome.',
    requiredFields: ['tournamentName'],
    actionPath: '/tournaments',
    actionLabel: 'View Final Standings',
    build: (data) => ({
      subject: `Tournament completed: ${value(data, 'tournamentName', 'CricketMitra Tournament')}`,
      title: 'Tournament Completed',
      lines: [
        `Hello ${value(data, 'name', 'Cricket Fan')},`,
        `${value(data, 'tournamentName', 'The tournament')} has been completed.`,
        `${value(data, 'winner') ? `Champion: ${value(data, 'winner')}. ` : ''}Thank you to all teams, captains, scorers and organizers for a great competition.`,
        'View the final points table and results on the tournament page.',
      ],
    }),
  },
  {
    id: 'announcement',
    name: 'Announcement',
    category: 'general',
    description: 'Official low-frequency platform or organizer announcement.',
    requiredFields: ['message'],
    actionPath: '/notifications/consent',
    actionLabel: 'Manage Notification Preferences',
    build: (data) => ({
      subject: `CricketMitra announcement: ${value(data, 'subject', 'Official update')}`,
      title: value(data, 'subject', 'CricketMitra Announcement'),
      lines: [
        `Hello ${value(data, 'name', 'Cricket Fan')},`,
        longValue(data, 'message', 'There is an official CricketMitra update for you.'),
        'You are receiving this because you opted in to CricketMitra updates. You can change your preferences at any time.',
      ],
    }),
  },
];

export const EMAIL_TEMPLATES_BY_ID: Record<EmailTemplateId, TemplateDefinition> = Object.fromEntries(
  EMAIL_TEMPLATE_DEFINITIONS.map((def) => [def.id, def])
) as Record<EmailTemplateId, TemplateDefinition>;

export const SAMPLE_TEMPLATE_DATA: Record<EmailTemplateId, TemplateData> = {
  welcome: { name: 'Aman Kumar', role: 'player' },
  email_verification: { name: 'Aman Kumar', code: '123456' },
  password_reset: { name: 'Aman Kumar', code: '654321' },
  security_alert: { name: 'Aman Kumar', event: 'password changed', when: 'Today, 6:30 PM IST' },
  organizer_approved: { name: 'Ravi Singh', clubName: 'Godda Cricket Club' },
  organizer_rejected: { name: 'Ravi Singh', reason: 'Organizer verification documents were incomplete.' },
  tournament_published: { name: 'Ravi Singh', tournamentName: 'Godda Premier League', venue: 'Stadium Ground', dates: '20-22 Dec 2026' },
  tournament_updated: { name: 'Aman Kumar', tournamentName: 'Godda Premier League', summary: 'Semi-final start time moved to 2:00 PM.' },
  registration_received: { name: 'Aman Kumar', teamName: 'Sarotiya Super Kings', tournamentName: 'Godda Premier League' },
  registration_approved: { name: 'Aman Kumar', teamName: 'Sarotiya Super Kings', tournamentName: 'Godda Premier League' },
  registration_rejected: { name: 'Aman Kumar', teamName: 'Sarotiya Super Kings', tournamentName: 'Godda Premier League', reason: 'Squad list incomplete.' },
  payment_received: { name: 'Aman Kumar', teamName: 'Sarotiya Super Kings', amount: '₹1,200', reference: 'UTR123456789', tournamentName: 'Godda Premier League' },
  payment_approved: { name: 'Aman Kumar', amount: '₹1,200', reference: 'UTR123456789', tournamentName: 'Godda Premier League' },
  payment_rejected: { name: 'Aman Kumar', reference: 'UTR123456789', tournamentName: 'Godda Premier League', reason: 'UTR could not be matched with the bank statement.' },
  match_scheduled: { name: 'Aman Kumar', teamA: 'Sarotiya Super Kings', teamB: 'Mahagama Royals', tournamentName: 'Godda Premier League', matchDate: '20 Dec 2026, 10:00 AM', venue: 'Stadium Ground' },
  match_reminder: { name: 'Aman Kumar', teamA: 'Sarotiya Super Kings', teamB: 'Mahagama Royals', matchDate: '20 Dec 2026, 10:00 AM', venue: 'Stadium Ground' },
  match_rescheduled: { name: 'Aman Kumar', teamA: 'Sarotiya Super Kings', teamB: 'Mahagama Royals', matchDate: '20 Dec 2026, 2:00 PM', venue: 'Stadium Ground', reason: 'Wet outfield.' },
  scorer_assigned: { name: 'Rahul Scorer', match: 'Sarotiya Super Kings vs Mahagama Royals', matchDate: '20 Dec 2026, 10:00 AM', venue: 'Stadium Ground' },
  captain_assigned: { name: 'Aman Kumar', teamName: 'Sarotiya Super Kings' },
  match_started: { name: 'Cricket Fan', teamA: 'Sarotiya Super Kings', teamB: 'Mahagama Royals', tournamentName: 'Godda Premier League' },
  match_completed: { name: 'Aman Kumar', teamA: 'Sarotiya Super Kings', teamB: 'Mahagama Royals', result: 'Sarotiya Super Kings won by 18 runs' },
  result_published: { name: 'Cricket Fan', match: 'Sarotiya Super Kings vs Mahagama Royals', result: 'Sarotiya Super Kings won by 18 runs' },
  tournament_completed: { name: 'Cricket Fan', tournamentName: 'Godda Premier League', winner: 'Sarotiya Super Kings' },
  announcement: { name: 'Cricket Fan', subject: 'Holiday match schedule', message: 'Weekend matches will begin at 9:00 AM to avoid evening fog. Please reach the ground 30 minutes early.' },
};

function buildHtmlShell(params: {
  title: string;
  lines: string[];
  actionUrl: string;
  actionLabel: string;
  includeOtpBox?: boolean;
}): string {
  const safeTitle = escapeHtml(params.title || 'CricketMitra Official Update');
  const siteUrl = getSiteUrl();
  const supportEmail = getSupportEmail();
  const actionLabel = escapeHtml(params.actionLabel || 'Open CricketMitra');
  const paragraphs = params.lines
    .filter((line) => String(line || '').trim().length > 0)
    .map((line) => `<p style="margin:0 0 14px 0;font-size:14px;line-height:1.65;color:#334155;">${escapeHtml(line).replace(/\n/g, '<br/>')}</p>`)
    .join('');

  const otpCode = params.includeOtpBox
    ? (params.lines.find((line) => /\b\d{6}\b/.test(line))?.match(/\b\d{6}\b/)?.[0] ?? null)
    : null;
  const otpSection = otpCode
    ? `<div style="margin:20px 0;padding:18px;background:#F8FAFC;border:2px dashed #16A36A;border-radius:14px;text-align:center;">
        <div style="font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#64748B;margin-bottom:6px;">Your 6-Digit Verification Code</div>
        <div style="font-family:'Courier New',Courier,monospace;font-size:32px;font-weight:900;letter-spacing:8px;color:#102D24;">${escapeHtml(otpCode)}</div>
      </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F7F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color-scheme:light;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F4F7F5;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E2E8F0;">
          <tr>
            <td style="background:#102D24;padding:24px 28px;border-bottom:3px solid #F4B942;">
              <div style="font-size:11px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:#F4B942;margin-bottom:4px;">CRICKETMITRA OFFICIAL</div>
              <div style="font-size:22px;font-weight:900;color:#FFFFFF;line-height:1.25;">${safeTitle}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 20px 28px;">
              ${paragraphs}
              ${otpSection}
              <div style="margin:24px 0 8px 0;text-align:center;">
                <a href="${escapeHtml(params.actionUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#16A36A;color:#FFFFFF;font-size:14px;font-weight:800;text-decoration:none;padding:12px 26px;border-radius:12px;">${actionLabel} &rarr;</a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;padding:18px 28px;border-top:1px solid #E2E8F0;text-align:center;">
              <div style="font-size:12px;font-weight:800;color:#102D24;margin-bottom:4px;">CricketMitra &bull; Grassroots Cricket Platform</div>
              <div style="font-size:11px;color:#64748B;line-height:1.5;">
                Need help? Contact us at <a href="mailto:${escapeHtml(supportEmail)}" style="color:#16A36A;font-weight:700;text-decoration:none;">${escapeHtml(supportEmail)}</a><br/>
                <a href="${escapeHtml(siteUrl)}/notifications/consent" style="color:#64748B;text-decoration:underline;">Manage Email Preferences</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildCricketMitraEmailHtml(params: {
  title: string;
  message: string;
  actionUrl?: string;
  actionLabel?: string;
}): string {
  const safeUrl = resolveActionUrl(params.actionUrl || '');
  const lines = String(params.message || '').split(/\n{2,}/).map((block) => block.trim()).filter(Boolean);
  return buildHtmlShell({
    title: params.title || 'CricketMitra Official Update',
    lines,
    actionUrl: safeUrl,
    actionLabel: params.actionLabel || 'Open CricketMitra',
    includeOtpBox: /\b\d{6}\b/.test(params.message || ''),
  });
}

export function buildCricketMitraEmailText(params: {
  title: string;
  message: string;
  actionUrl?: string;
  actionLabel?: string;
}): string {
  const safeUrl = resolveActionUrl(params.actionUrl || '');
  return [
    'CRICKETMITRA OFFICIAL',
    params.title || 'CricketMitra Official Update',
    '',
    String(params.message || '').trim(),
    '',
    `${params.actionLabel || 'Open CricketMitra'}: ${safeUrl}`,
    `Support: ${getSupportEmail()}`,
    `Manage preferences: ${getSiteUrl()}/notifications/consent`,
  ].join('\n');
}

export function renderEmailTemplate(
  id: EmailTemplateId,
  data: TemplateData = {},
  actionPathOverride?: string
): RenderedEmail {
  const def = EMAIL_TEMPLATES_BY_ID[id];
  if (!def) {
    throw new Error(`Unknown email template: ${String(id)}`);
  }
  const built = def.build(data || {});
  const subject = cleanSubject(built.subject);
  const title = cleanLine(built.title, def.name);
  const actionUrl = resolveActionUrl(actionPathOverride || def.actionPath);
  const html = buildHtmlShell({
    title,
    lines: built.lines,
    actionUrl,
    actionLabel: def.actionLabel,
    includeOtpBox: id === 'email_verification' || id === 'password_reset',
  });
  const text = [
    'CRICKETMITRA OFFICIAL',
    title,
    '',
    ...built.lines,
    '',
    `${def.actionLabel}: ${actionUrl}`,
    `Support: ${getSupportEmail()}`,
    `Manage preferences: ${getSiteUrl()}/notifications/consent`,
  ].join('\n');

  return {
    id,
    name: def.name,
    category: def.category,
    subject,
    title,
    html,
    text,
    actionUrl,
    actionLabel: def.actionLabel,
  };
}

export function listEmailTemplates() {
  return EMAIL_TEMPLATE_DEFINITIONS.map((def) => ({
    id: def.id,
    name: def.name,
    category: def.category,
    description: def.description,
    requiredFields: def.requiredFields,
    actionPath: def.actionPath,
    actionLabel: def.actionLabel,
  }));
}
