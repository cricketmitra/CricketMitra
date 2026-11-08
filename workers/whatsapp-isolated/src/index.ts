/**
 * CricketMitra - Isolated WhatsApp Worker Entrypoint
 * Standalone Node.js service for persistent socket connections.
 */

import http from 'http';
import { notificationConsumer } from './notificationConsumer.js';
import { sessionManager } from './sessionManager.js';

const PORT = process.env.PORT || 4000;
const ENABLED = process.env.ENABLE_EXPERIMENTAL_WHATSAPP === 'true';

console.log('========================================================');
console.log('CricketMitra - Experimental WhatsApp Worker');
console.log(`Enabled: ${ENABLED}`);
console.log('Architecture: Isolated persistent worker outside Vercel');
console.log('========================================================');

if (ENABLED) {
  notificationConsumer.start();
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

server.listen(PORT, () => {
  console.log(`[WhatsAppWorker] Health server listening on port ${PORT}`);
});

// Graceful shutdown handling
process.on('SIGTERM', () => {
  console.log('[WhatsAppWorker] SIGTERM received. Shutting down gracefully...');
  notificationConsumer.stop();
  server.close(() => process.exit(0));
});

process.on('SIGINT', () => {
  console.log('[WhatsAppWorker] SIGINT received. Shutting down gracefully...');
  notificationConsumer.stop();
  server.close(() => process.exit(0));
});
