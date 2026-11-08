# CricketMitra – Isolated WhatsApp Worker (Experimental)

> **Important Architecture & Policy Notice:**  
> This worker is **strictly isolated** from the main Next.js web application deployed on Vercel and the core Supabase database. It is an **optional, experimental feature** that is **disabled by default** during Phase 1–6 production launches.

---

## 1. Why Is This Worker Isolated?

1. **Vercel Serverless Incompatibility:**  
   Vercel functions are stateless and ephemeral (they spin down after execution). Maintaining persistent WebSocket sessions for WhatsApp Web / Linked Devices requires a persistent, stateful Node.js runtime.
2. **Platform Stability Guarantee:**  
   If WhatsApp updates its web protocol or invalidates a session, **the main CricketMitra platform (tournaments, live scoring, email notifications, standings, Android app) must never crash or suffer downtime**.
3. **Security & Credential Protection:**  
   WhatsApp session credentials must never be exposed to browser clients, mobile devices, or public APIs. Disconnecting immediately purges credentials while retaining historical message audit logs.

---

## 2. Policy & Risk Safeguards

- **No Official Meta Affiliation:** This service does not use Meta's WhatsApp Cloud API or Business API. It uses organizer-owned Linked Device web sessions.
- **Explicit Recipient Opt-In:** Notifications are only sent to users who explicitly opted in.
- **Rate Limits:** Maximum 100 messages/day per organizer.
- **No Ball-by-Ball Spam:** Ball-by-ball commentary is streamed via Supabase Realtime / Web, **never spammed over WhatsApp**.
- **Instant Disconnect:** Organizers can revoke their linked device session at any time from `/dashboard/whatsapp`.

---

## 3. Deployment

This worker can be deployed independently on long-running container services such as:
- **Railway.app**
- **Render.com** (Web Service or Background Worker)
- **Fly.io**
- **Self-hosted VPS** (Docker / PM2)

### Environment Variables
```env
PORT=4000
ENABLE_EXPERIMENTAL_WHATSAPP=false # Set to true to activate
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```
