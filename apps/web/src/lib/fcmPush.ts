import { createSign } from 'node:crypto';

interface ServiceAccount {
  project_id: string;
  private_key: string;
  client_email: string;
  token_uri?: string;
}

function base64Url(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

async function getFirebaseAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  );
  const unsigned = `${header}.${claim}`;
  const signer = createSign('RSA-SHA256');
  signer.update(unsigned);
  const sig = signer.sign(sa.private_key, 'base64url');
  const jwt = `${unsigned}.${sig}`;

  const res = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data?.access_token) {
    throw new Error(`FCM OAuth token failed with HTTP ${res.status}`);
  }
  return String(data.access_token);
}

export async function sendFcmPush(opts: {
  title: string;
  body: string;
  topic?: string;
  token?: string;
  data?: Record<string, string>;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) return { ok: false, error: 'FIREBASE_SERVICE_ACCOUNT_JSON not configured' };

  try {
    const sa = JSON.parse(raw) as ServiceAccount;
    const accessToken = await getFirebaseAccessToken(sa);
    const message: Record<string, unknown> = {
      notification: { title: opts.title, body: opts.body },
      android: {
        priority: 'HIGH',
        notification: { sound: 'default', channel_id: 'cricketmitra_alerts' },
      },
      data: opts.data || {},
    };
    if (opts.token) {
      message.token = opts.token;
    } else {
      message.topic = opts.topic || 'all_users';
    }

    const res = await fetch(
      `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message }),
      }
    );
    const out = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error('[fcmPush] FCM send failed', res.status, out?.error?.status || '');
      return { ok: false, error: 'Push delivery failed' };
    }
    return { ok: true, id: out?.name };
  } catch (e: unknown) {
    console.error('[fcmPush] unexpected error', e instanceof Error ? e.message : 'unknown');
    return { ok: false, error: 'Push delivery failed' };
  }
}
