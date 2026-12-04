import path from 'node:path';
import http from 'node:http';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { WebSocketServer, type WebSocket } from 'ws';
import { store } from './store.js';
import { detectActiveEngine, processCallerTurn } from './aiEngine.js';
import { executeDispatchTool } from './tools.js';
import {
  attachTwilioConversationRelay,
  buildConversationRelayTwiml,
  validateTwilioWsRequest,
} from './twilioRelay.js';
import type { DispatchTicket, SystemCapabilities, VerticalId } from './types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ROOT = path.resolve(__dirname, '..');
const PROJECT_ROOT = path.resolve(SERVER_ROOT, '..');

// Load .env from project root or server directory regardless of cwd
dotenv.config({ path: path.join(PROJECT_ROOT, '.env') });
dotenv.config({ path: path.join(SERVER_ROOT, '.env') });

const PORT = Number(process.env.PORT || 8787);
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');

function getCapabilities(): SystemCapabilities {
  const wsBase = PUBLIC_BASE_URL.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:');
  return {
    activeEngine: detectActiveEngine(),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    geminiModel: process.env.GEMINI_MODEL || 'gemini-4-hydrogen',
    groqConfigured: Boolean(process.env.GROQ_API_KEY),
    twilioConfigured: Boolean(
      process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.TWILIO_PHONE_NUMBER,
    ),
    twilioPhoneNumber: process.env.TWILIO_PHONE_NUMBER || 'Not connected yet (Web Simulator active)',
    twimlWebhookUrl: `${PUBLIC_BASE_URL}/twiml`,
    twilioWsUrl: `${wsBase}/ws/twilio`,
  };
}

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'DispatchFlow', capabilities: getCapabilities() });
});

// Full dashboard state
app.get('/api/state', (_req, res) => {
  res.json(store.getSnapshot(getCapabilities()));
});

// Switch active business vertical (SwiftFix, MedPulse, CampusHub)
app.post('/api/vertical', (req, res) => {
  const verticalId = req.body?.verticalId as VerticalId;
  store.setActiveVertical(verticalId);
  res.json(store.getSnapshot(getCapabilities()));
});

// Start a simulated browser voice/text call
app.post('/api/simulator/start', (req, res) => {
  const callerName = typeof req.body?.callerName === 'string' ? req.body.callerName : undefined;
  const callerPhone = typeof req.body?.callerPhone === 'string' ? req.body.callerPhone : '+919876543210';
  const verticalId = req.body?.verticalId as VerticalId | undefined;
  const session = store.createCall({
    source: 'web_simulator',
    callerName,
    callerPhone,
    verticalId,
    engineUsed: detectActiveEngine(),
  });
  res.json({ call: session });
});

// Send caller utterance to active simulated call
app.post('/api/simulator/turn', async (req, res) => {
  const callSid = String(req.body?.callSid || '');
  const utterance = String(req.body?.utterance || '').trim();
  if (!callSid || !utterance) {
    res.status(400).json({ error: 'callSid and utterance are required' });
    return;
  }
  const result = await processCallerTurn(callSid, utterance);
  res.json(result);
});

// Trigger mid-sentence barge-in interrupt
app.post('/api/simulator/interrupt', (req, res) => {
  const callSid = String(req.body?.callSid || '');
  const heardUpTo = typeof req.body?.heardUpTo === 'string' ? req.body.heardUpTo : undefined;
  if (!callSid) {
    res.status(400).json({ error: 'callSid required' });
    return;
  }
  store.markInterrupt(callSid, heardUpTo);
  res.json({ ok: true });
});

// Send keypad DTMF digit (e.g. "1" triggers priority escalation)
app.post('/api/simulator/dtmf', async (req, res) => {
  const callSid = String(req.body?.callSid || '');
  const digit = String(req.body?.digit || '');
  if (!callSid || !digit) {
    res.status(400).json({ error: 'callSid and digit required' });
    return;
  }
  store.recordDtmf(callSid, digit);
  if (digit === '1') {
    await executeDispatchTool(callSid, 'escalate_emergency', {
      location: 'Keypad [1] Emergency Trigger',
      issue_summary: 'Caller pressed [1] on phone keypad for immediate human supervisor attention',
      severity: 'critical',
    });
    store.appendTranscript(callSid, {
      role: 'agent',
      text: 'Priority emergency alert activated. A supervisor is watching live—tell me your exact location and what is happening.',
      engine: detectActiveEngine(),
    });
  }
  res.json({ ok: true });
});

// End simulated call
app.post('/api/simulator/end', (req, res) => {
  const callSid = String(req.body?.callSid || '');
  if (!callSid) {
    res.status(400).json({ error: 'callSid required' });
    return;
  }
  store.endCall(callSid, 'Call completed via DispatchFlow Mission Control.');
  res.json({ ok: true });
});

// Acknowledge emergency alert
app.post('/api/alerts/:id/ack', (req, res) => {
  const ok = store.acknowledgeAlert(req.params.id);
  res.json({ ok });
});

// Update ticket status
app.post('/api/tickets/:id/status', (req, res) => {
  const status = req.body?.status as DispatchTicket['status'];
  const ok = store.updateTicketStatus(req.params.id, status);
  res.json({ ok });
});

// Reset demo state cleanly
app.post('/api/reset', (_req, res) => {
  store.resetDemoData();
  res.json(store.getSnapshot(getCapabilities()));
});

// Twilio Voice Webhook -> returns ConversationRelay TwiML
app.all('/twiml', (req, res) => {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = req.headers['x-forwarded-proto'] || (String(host).includes('localhost') ? 'http' : 'https');
  const wsProto = proto === 'https' ? 'wss' : 'ws';
  const wsUrl = process.env.PUBLIC_BASE_URL
    ? `${PUBLIC_BASE_URL.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:')}/ws/twilio`
    : `${wsProto}://${host}/ws/twilio`;

  res.type('text/xml').send(buildConversationRelayTwiml(wsUrl));
});

// Serve built web UI when present (single-server deploy on Oracle / Render / Azure!)
const webDistDir = path.join(PROJECT_ROOT, 'web', 'dist');
if (fs.existsSync(webDistDir)) {
  app.use(express.static(webDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/twiml') || req.path.startsWith('/ws')) {
      next();
      return;
    }
    res.sendFile(path.join(webDistDir, 'index.html'));
  });
}

const server = http.createServer(app);
const dashboardClients = new Set<WebSocket>();

const wssDashboard = new WebSocketServer({ noServer: true });
const wssTwilio = new WebSocketServer({ noServer: true });

wssDashboard.on('connection', (ws) => {
  dashboardClients.add(ws);
  ws.send(JSON.stringify({ type: 'snapshot', payload: store.getSnapshot(getCapabilities()) }));
  ws.on('close', () => dashboardClients.delete(ws));
});

wssTwilio.on('connection', (ws) => {
  attachTwilioConversationRelay(ws);
});

server.on('upgrade', (request, socket, head) => {
  const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);

  if (url.pathname === '/ws/dashboard') {
    wssDashboard.handleUpgrade(request, socket, head, (ws) => {
      wssDashboard.emit('connection', ws, request);
    });
    return;
  }

  if (url.pathname === '/ws/twilio') {
    const caps = getCapabilities();
    if (!validateTwilioWsRequest(request, caps.twilioWsUrl)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
    wssTwilio.handleUpgrade(request, socket, head, (ws) => {
      wssTwilio.emit('connection', ws, request);
    });
    return;
  }

  socket.destroy();
});

store.subscribe(() => {
  const msg = JSON.stringify({ type: 'snapshot', payload: store.getSnapshot(getCapabilities()) });
  for (const client of dashboardClients) {
    if (client.readyState === client.OPEN) {
      client.send(msg);
    }
  }
});

server.listen(PORT, () => {
  const caps = getCapabilities();
  console.log(`\n  DispatchFlow Server live on http://localhost:${PORT}`);
  console.log(`  Active AI Engine : ${caps.activeEngine.toUpperCase()} (${caps.geminiConfigured ? caps.geminiModel : 'ready for free GEMINI_API_KEY'})`);
  console.log(`  Twilio Webhook   : ${caps.twimlWebhookUrl}`);
  console.log(`  Twilio Relay WS  : ${caps.twilioWsUrl}\n`);
});
