import { getSiteUrl, getSupportEmail } from './siteConfig';
/**
 * CricketMitra Branded HTML Email Template Generator
 * Produces responsive, email-client-safe HTML with deep emerald (#102D24),
 * pitch green (#16A36A), and gold (#F4B942) accents.
 */

function escapeHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildCricketMitraEmailHtml(params: {
  title: string;
  message: string;
  actionUrl?: string;
  actionLabel?: string;
}): string {
  const safeTitle = escapeHtml(params.title || 'CricketMitra Official Update');
  const siteUrl = getSiteUrl();
  const supportEmail = getSupportEmail();
  const safeUrl =
    params.actionUrl && /^https?:\/\//i.test(params.actionUrl.trim())
      ? params.actionUrl.trim()
      : siteUrl;
  const safeLabel = escapeHtml(params.actionLabel || 'Open CricketMitra');

  // Detect a standalone 6-digit OTP code in the message to render a prominent OTP box
  const otpMatch = params.message.match(/\b(\d{6})\b/);
  const otpCode = otpMatch ? otpMatch[1] : null;

  const formattedParagraphs = params.message
    .split(/\n{2,}/)
    .map((block) => {
      const escaped = escapeHtml(block.trim()).replace(/\n/g, '<br/>');
      return `<p style="margin:0 0 14px 0;font-size:14px;line-height:1.65;color:#334155;">${escaped}</p>`;
    })
    .join('');

  const otpSection = otpCode
    ? `<div style="margin:20px 0;padding:18px;background:#F8FAFC;border:2px dashed #16A36A;border-radius:14px;text-align:center;">
        <div style="font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#64748B;margin-bottom:6px;">
          Your 6-Digit Verification Code
        </div>
        <div style="font-family:'Courier New',Courier,monospace;font-size:32px;font-weight:900;letter-spacing:8px;color:#102D24;">
          ${otpCode}
        </div>
      </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F7F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F4F7F5;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E2E8F0;box-shadow:0 8px 24px rgba(16,45,36,0.08);">
          <!-- Header -->
          <tr>
            <td style="background:#102D24;padding:24px 28px;border-bottom:3px solid #F4B942;">
              <div style="font-size:11px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:#F4B942;margin-bottom:4px;">
                CRICKETMITRA OFFICIAL
              </div>
              <div style="font-size:22px;font-weight:900;color:#FFFFFF;line-height:1.25;">
                ${safeTitle}
              </div>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:28px 28px 20px 28px;">
              ${formattedParagraphs}
              ${otpSection}
              <div style="margin:24px 0 8px 0;text-align:center;">
                <a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#16A36A;color:#FFFFFF;font-size:14px;font-weight:800;text-decoration:none;padding:12px 26px;border-radius:12px;">
                  ${safeLabel} &rarr;
                </a>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#F8FAFC;padding:18px 28px;border-top:1px solid #E2E8F0;text-align:center;">
              <div style="font-size:12px;font-weight:800;color:#102D24;margin-bottom:4px;">
                CricketMitra &bull; Grassroots Cricket Platform
              </div>
              <div style="font-size:11px;color:#64748B;line-height:1.5;">
                Need help? Contact us at <a href="mailto:${escapeHtml(supportEmail)}" style="color:#16A36A;font-weight:700;text-decoration:none;">${escapeHtml(supportEmail)}</a>
                <br/>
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
