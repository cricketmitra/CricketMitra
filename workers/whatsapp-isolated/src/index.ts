/**
 * CricketMitra - Isolated WhatsApp Worker Entrypoint
 * Standalone Node.js service for persistent socket connections.
 */

import http from 'http';
import dotenv from 'dotenv';
import { notificationConsumer } from './notificationConsumer.js';

dotenv.config();

const PORT = process.env.PORT || 4000;
const ENABLED = process.env.ENABLE_EXPERIMENTAL_WHATSAPP === 'true';

console.log('========================================================');
console.log('CricketMitra - Experimental WhatsApp Worker');
console.log(`Enabled: ${ENABLED}`);
console.log('Architecture: Isolated persistent worker outside Vercel');
console.log('========================================================');

if (ENABLED) {
  notificationConsumer.start().catch((err) => {
    console.error('[WhatsAppWorker] Failed to start notification consumer:', err);
    process.exit(1);
  });
} else {
  console.log('[WhatsAppWorker] Service in standby mode (Feature flag disabled by default).');
}

// Lightweight HTTP server for platform health checks (Railway, Render, Fly.io)
const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        status: 'ok',
        service: 'cricketmitra-whatsapp-worker',
        enabled: ENABLED,
        timestamp: new Date().toISOString(),
      })
    );
    return;
  }

  res.writeHead(404);
  res.end('Not Found');
});

server.on('error', (err) => {
  console.error('[WhatsAppWorker] HTTP server error:', err);
  process.exit(1);
});

server.listen(PORT, () => {
  console.log(`[WhatsAppWorker] Health server listening on port ${PORT}`);
});

function shutdown(signal: string) {
  console.log(`[WhatsAppWorker] ${signal} received. Shutting down gracefully...`);
  notificationConsumer.stop();
  const forceExit = setTimeout(() => process.exit(1), 5000);
  forceExit.unref();
  server.close(() => {
    clearTimeout(forceExit);
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
