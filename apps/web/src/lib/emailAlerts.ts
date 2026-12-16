/**
 * CricketMitra Centralized Email Notification Service
 * Dispatches automated transactional notifications via cricketmitraofficial@gmail.com
 */

const PUBLIC_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://cricketmitra.vercel.app')
  .split(',')[0]
  .trim()
  .replace(/\/+$/, '');
export const OFFICIAL_SUPPORT_EMAIL = (
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'cricketmitraofficial@gmail.com'
).trim();

export async function sendEmailAlert(params: {
  to: string;
  subject: string;
  title: string;
  message: string;
  matchUrl?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch('/api/notifications/send-email', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: params.to,
        subject: params.subject,
        title: params.title,
        message: params.message,
        matchUrl: params.matchUrl || PUBLIC_SITE_URL,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { success: false, error: data?.error || `HTTP ${res.status}` };
    }
    return { success: !!data.success, error: data.error };
  } catch {
    return { success: false, error: 'Email dispatch failed' };
  }
}

/**
 * 1. Send OTP for Forgot Password
 */
export async function sendPasswordResetOtpEmail(toEmail: string, otpCode: string, name?: string) {
  return sendEmailAlert({
    to: toEmail,
    subject: `🔐 CricketMitra Password Reset OTP: ${otpCode}`,
    title: `Password Reset Verification Code`,
    message: `Hello ${name || 'Member'},\n\nYour 6-digit one-time password (OTP) to reset your CricketMitra account password is:\n\n👉  ${otpCode}  👈\n\nThis OTP is valid for 10 minutes. If you did not request a password reset, please ignore this email or contact support at ${OFFICIAL_SUPPORT_EMAIL}.`,
    matchUrl: `${PUBLIC_SITE_URL}/login`,
  });
}

/**
 * 2. Send Welcome Alert to Newly Registered Tournament Host
 */
export async function sendHostWelcomeEmail(toEmail: string, hostName: string, clubName: string, loginId: string) {
  return sendEmailAlert({
    to: toEmail,
    subject: `🏏 Welcome to CricketMitra - Tournament Host Account Activated!`,
    title: `Organizer Account Activated: ${clubName}`,
    message: `Hello ${hostName},\n\nWelcome to CricketMitra! Your tournament organizer account for ${clubName} has been successfully created.\n\n👤 Login ID: ${loginId}\n🌐 Host Dashboard: ${PUBLIC_SITE_URL}/dashboard\n\nFrom your dashboard, you can host tournaments, approve team squad entries, schedule fixtures, and generate passes for ground scorers and field umpires.\n\nPlay Fair, Play True!\nCricketMitra Platform Team`,
    matchUrl: `${PUBLIC_SITE_URL}/dashboard`,
  });
}

/**
 * 3. Send Notification when a Tournament is Published
 */
export async function sendTournamentPublishedEmail(toEmail: string, tournamentName: string, venue: string, dates: string) {
  return sendEmailAlert({
    to: toEmail,
    subject: `🏆 Tournament Published: ${tournamentName}`,
    title: `Your Tournament is Now Live on CricketMitra`,
    message: `Congratulations! ${tournamentName} has been officially published.\n\n📍 Venue Ground: ${venue}\n📅 Dates: ${dates}\n\nLocal cricket teams can now view details and submit squad registrations online.\nManage incoming entries anytime from your Organizer Dashboard: ${PUBLIC_SITE_URL}/dashboard`,
    matchUrl: `${PUBLIC_SITE_URL}/dashboard`,
  });
}

/**
 * 4. Send Alert to Host when a Team Registers
 */
export async function sendNewTeamRegisteredAlertToHost(
  hostEmail: string,
  teamName: string,
  captainName: string,
  captainPhone: string,
  tournamentName: string,
  utr: string
) {
  return sendEmailAlert({
    to: hostEmail,
    subject: `⚡ New Team Registration: ${teamName} joined ${tournamentName}`,
    title: `New Team Entry Awaiting Host Review`,
    message: `Hello Tournament Organizer,\n\nA new team has submitted entry for ${tournamentName}:\n\n🏏 Team Name: ${teamName}\n👤 Captain: ${captainName} (${captainPhone})\n💳 Payment UTR: ${utr}\n\nPlease sign in to your Organizer Dashboard to review player eligibility and confirm the spot:\n${PUBLIC_SITE_URL}/dashboard`,
    matchUrl: `${PUBLIC_SITE_URL}/dashboard`,
  });
}

/**
 * 5. Send Team Status Confirmation to Captain
 */
export async function sendTeamStatusUpdateToCaptain(
  captainEmail: string,
  teamName: string,
  tournamentName: string,
  status: 'approved' | 'rejected',
  reason?: string
) {
  const isApproved = status === 'approved';
  return sendEmailAlert({
    to: captainEmail,
    subject: isApproved
      ? `✅ Team Spot Confirmed: ${teamName} in ${tournamentName}`
      : `⚠️ Registration Update: ${teamName} in ${tournamentName}`,
    title: isApproved ? `Your Tournament Entry is Approved!` : `Application Update`,
    message: isApproved
      ? `Congratulations Captain! Your team *${teamName}* has been officially verified and approved for *${tournamentName}* by the tournament committee.\n\nYou can view fixtures and manage your Starting XI lineup from your Team Dashboard:\n${PUBLIC_SITE_URL}/dashboard/team`
      : `Hello Captain,\n\nYour registration for team *${teamName}* in *${tournamentName}* was not approved.\nReason: ${reason || 'Incomplete details or payment verification pending'}.\n\nPlease contact the tournament organizing committee for clarifications.`,
    matchUrl: `${PUBLIC_SITE_URL}/dashboard/team`,
  });
}
