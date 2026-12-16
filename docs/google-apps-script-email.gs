/**
 * CricketMitra Official Email Webhook (Google Apps Script - script.new)
 *
 * Setup Instructions:
 * 1. Open https://script.new while signed into cricketmitraofficial@gmail.com
 * 2. Paste this entire file into Code.gs and save.
 * 3. Go to Project Settings -> Script Properties and add:
 *    - WEBHOOK_SECRET = (same value as GOOGLE_APPS_SCRIPT_SECRET in Vercel)
 * 4. Click Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Copy the Web app URL into Vercel env: GOOGLE_APPS_SCRIPT_WEBHOOK_URL
 */

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return jsonResponse({
    status: 'ok',
    service: 'CricketMitra Email Webhook',
    remainingDailyQuota: MailApp.getRemainingDailyQuota(),
  });
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var expectedSecret = PropertiesService.getScriptProperties().getProperty('WEBHOOK_SECRET');

    if (!expectedSecret || body.secret !== expectedSecret) {
      return jsonResponse({ status: 'error', error: 'Unauthorized secret' });
    }

    var to = String(body.to || '').trim();
    if (!to || to.indexOf('@') === -1) {
      return jsonResponse({ status: 'error', error: 'Invalid recipient email' });
    }

    var quota = MailApp.getRemainingDailyQuota();
    if (quota <= 0) {
      return jsonResponse({ status: 'error', error: 'Daily Gmail quota exhausted', remainingDailyQuota: 0 });
    }

    var subject = String(body.subject || 'CricketMitra Official Alert').slice(0, 200);
    var message = String(body.message || 'Official update from CricketMitra.');
    var htmlBody = body.htmlBody ? String(body.htmlBody) : undefined;

    MailApp.sendEmail({
      to: to,
      subject: subject,
      body: message,
      htmlBody: htmlBody,
      name: 'CricketMitra Official',
      replyTo: 'cricketmitraofficial@gmail.com',
    });

    return jsonResponse({
      status: 'success',
      to: to,
      remainingDailyQuota: MailApp.getRemainingDailyQuota(),
    });
  } catch (err) {
    return jsonResponse({
      status: 'error',
      error: err && err.message ? err.message : String(err),
    });
  }
}
