import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  EMAIL_TEMPLATE_DEFINITIONS,
  SAMPLE_TEMPLATE_DATA,
  listEmailTemplates,
  renderEmailTemplate,
  escapeHtml,
  buildCricketMitraEmailHtml,
  buildCricketMitraEmailText,
} from '../src/lib/emailTemplate';
import type { EmailTemplateId } from '../src/lib/emailTemplate';
import { getSiteUrl } from '../src/lib/siteConfig';

describe('CricketMitra 24 transaction email templates', () => {
  it('defines and lists all 24 required templates', () => {
    assert.equal(EMAIL_TEMPLATE_DEFINITIONS.length, 24);
    assert.equal(listEmailTemplates().length, 24);
    const ids = new Set(EMAIL_TEMPLATE_DEFINITIONS.map((t) => t.id));
    const required: EmailTemplateId[] = [
      'welcome', 'email_verification', 'password_reset', 'security_alert',
      'organizer_approved', 'organizer_rejected', 'tournament_published', 'tournament_updated',
      'registration_received', 'registration_approved', 'registration_rejected',
      'payment_received', 'payment_approved', 'payment_rejected',
      'match_scheduled', 'match_reminder', 'match_rescheduled', 'scorer_assigned',
      'captain_assigned', 'match_started', 'match_completed', 'result_published',
      'tournament_completed', 'announcement',
    ];
    for (const id of required) assert.ok(ids.has(id), `missing template ${id}`);
  });

  it('renders responsive HTML + plain text with branding for every template', () => {
    const siteUrl = getSiteUrl();
    for (const def of EMAIL_TEMPLATE_DEFINITIONS) {
      const rendered = renderEmailTemplate(def.id, SAMPLE_TEMPLATE_DATA[def.id]);
      assert.match(rendered.html, /<!DOCTYPE html>/i);
      assert.match(rendered.html, /CricketMitra/i);
      assert.match(rendered.html, /viewport/i);
      assert.ok(rendered.text.includes('CRICKETMITRA OFFICIAL'));
      assert.ok(rendered.subject.length > 0 && rendered.subject.length <= 180);
      assert.ok(!/[\r\n]/.test(rendered.subject));
      assert.ok(rendered.actionUrl.startsWith(siteUrl), `action URL for ${def.id} should use site URL`);
      assert.ok(rendered.text.includes(rendered.actionUrl));
      assert.ok(!/undefined|null|\[object Object\]/.test(rendered.html), `placeholder leaked in ${def.id}`);
    }
  });

  it('escapes untrusted HTML in template values and strips subject newlines', () => {
    const xss = '<script>alert("x")</script>';
    assert.equal(escapeHtml(xss), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
    const rendered = renderEmailTemplate('announcement', {
      name: 'A & B <img src=x onerror=alert(1)>',
      subject: 'Hello\r\nBcc: attacker@example.com',
      message: '<b>Bold</b> & "quoted"\n\nSecond paragraph',
    });
    assert.ok(!rendered.html.includes('<script>'));
    assert.ok(!rendered.html.includes('<img src=x'));
    assert.ok(rendered.html.includes('&lt;img src=x onerror=alert(1)&gt;'));
    assert.ok(rendered.html.includes('&lt;b&gt;Bold&lt;/b&gt;'));
    assert.ok(rendered.html.includes('&quot;quoted&quot;'));
    assert.ok(!/[\r\n]/.test(rendered.subject));
    assert.match(rendered.subject, /Hello Bcc: attacker@example\.com/); // CRLF stripped, header injection impossible
  });

  it('never allows unsafe action URLs and falls back to the official site', () => {
    const siteUrl = getSiteUrl();
    const js = renderEmailTemplate('welcome', { name: 'Aman' }, 'javascript:alert(1)');
    assert.equal(js.actionUrl, siteUrl);
    assert.ok(!js.html.includes('javascript:'));
    const protocolRelative = renderEmailTemplate('welcome', { name: 'Aman' }, '//evil.example/phish');
    assert.equal(protocolRelative.actionUrl, siteUrl);
    const safePath = renderEmailTemplate('welcome', { name: 'Aman' }, '/tournaments');
    assert.equal(safePath.actionUrl, `${siteUrl}/tournaments`);
    const safeHttps = renderEmailTemplate('welcome', { name: 'Aman' }, 'https://cricketmitra.in/results');
    assert.equal(safeHttps.actionUrl, 'https://cricketmitra.in/results');
  });

  it('includes OTP code boxes for verification and password reset only', () => {
    const verify = renderEmailTemplate('email_verification', { name: 'Aman', code: '123456' });
    assert.ok(verify.html.includes('>123456<'));
    assert.ok(verify.html.includes('Verification Code'));
    const reset = renderEmailTemplate('password_reset', { name: 'Aman', code: '654321' });
    assert.ok(reset.html.includes('>654321<'));
    const welcome = renderEmailTemplate('welcome', { name: 'Aman' });
    assert.ok(!welcome.html.includes('Verification Code'));
  });

  it('builds generic branded HTML/text emails with safe URLs', () => {
    const html = buildCricketMitraEmailHtml({
      title: 'Official Update',
      message: 'Line one.\n\nLine two with <tag>.',
      actionUrl: 'https://cricketmitra.in/tournaments',
      actionLabel: 'View Events',
    });
    const text = buildCricketMitraEmailText({
      title: 'Official Update',
      message: 'Line one.',
      actionUrl: 'https://cricketmitra.in/tournaments',
    });
    assert.ok(html.includes('Line one.'));
    assert.ok(html.includes('&lt;tag&gt;'));
    assert.ok(html.includes('View Events'));
    assert.ok(text.includes('Official Update'));
    assert.ok(text.includes('https://cricketmitra.in/tournaments'));
  });
});
