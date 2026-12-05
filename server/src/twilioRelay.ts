import type { IncomingMessage } from 'node:http';
import type { WebSocket } from 'ws';
import twilio from 'twilio';
import { store } from './store.js';
import { detectActiveEngine, processCallerTurn } from './aiEngine.js';
import { executeDispatchTool } from './tools.js';

interface TwilioRelayEvent {
  type: 'setup' | 'prompt' | 'interrupt' | 'dtmf' | 'error';
  callSid?: string;
  from?: string;
  to?: string;
  voicePrompt?: string;
  utteranceUntilInterrupt?: string;
  digit?: string;
  description?: string;
  customParameters?: Record<string, string>;
}

export function buildConversationRelayTwiml(wsUrl: string): string {
  const vertical = store.getVertical();
  const escapedGreeting = vertical.welcomeGreeting
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <ConversationRelay
      url="${wsUrl}"
      welcomeGreeting="${escapedGreeting}"
      dtmfDetection="true"
      interruptible="true"
      ttsProvider="Google"
      voice="en-IN-Journey-F"
      transcriptionProvider="Deepgram"
      speechModel="nova-3-general"
    >
      <Parameter name="verticalId" value="${vertical.id}" />
    </ConversationRelay>
  </Connect>
</Response>`;
}

export function validateTwilioWsRequest(req: IncomingMessage, expectedWsUrl: string): boolean {
  if (process.env.TWILIO_VALIDATE_SIGNATURES !== 'true') return true;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const signature = req.headers['x-twilio-signature'];
  if (!authToken || typeof signature !== 'string') return false;
  return twilio.validateRequest(authToken, signature, expectedWsUrl, {});
}

function splitIntoSpokenChunks(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const sentences = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [cleaned];
  return sentences.map((s) => s.trim()).filter(Boolean);
}

export function attachTwilioConversationRelay(ws: WebSocket): void {
  let activeCallSid = '';
  let activeGenerationToken = 0;

  ws.on('message', async (raw) => {
    let event: TwilioRelayEvent;
    try {
      event = JSON.parse(raw.toString()) as TwilioRelayEvent;
    } catch {
      return;
    }

    switch (event.type) {
      case 'setup': {
        activeCallSid = event.callSid || `TW-${Date.now()}`;
        const callerPhone = event.from || '+10000000000';
        store.createCall({
          callSid: activeCallSid,
          verticalId: store.activeVerticalId,
          source: 'twilio_phone',
          callerPhone,
          engineUsed: detectActiveEngine(),
        });
        console.log(`[Twilio Relay] Call connected: ${activeCallSid} from ${callerPhone}`);
        break;
      }

      case 'prompt': {
        if (!activeCallSid || !event.voicePrompt?.trim()) break;
        const myToken = ++activeGenerationToken;
        const { replyText } = await processCallerTurn(activeCallSid, event.voicePrompt.trim());

        // Stream sentence chunks cleanly so caller hears voice immediately and barge-in cuts off fast
        const chunks = splitIntoSpokenChunks(replyText);
        for (let i = 0; i < chunks.length; i += 1) {
          if (myToken !== activeGenerationToken || ws.readyState !== ws.OPEN) break;
          const isLast = i === chunks.length - 1;
          ws.send(
            JSON.stringify({
              type: 'text',
              token: isLast ? chunks[i] : `${chunks[i]} `,
              last: isLast,
            }),
          );
        }
        break;
      }

      case 'interrupt': {
        activeGenerationToken += 1;
        if (activeCallSid) {
          store.markInterrupt(activeCallSid, event.utteranceUntilInterrupt);
        }
        break;
      }

      case 'dtmf': {
        if (!activeCallSid || !event.digit) break;
        store.recordDtmf(activeCallSid, event.digit);
        if (event.digit === '1') {
          await executeDispatchTool(activeCallSid, 'escalate_emergency', {
            location: 'Caller pressed 1 for priority emergency escalation',
            issue_summary: 'Caller pressed DTMF keypad [1] requesting immediate supervisor escalation',
            severity: 'critical',
          });
          if (ws.readyState === ws.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'text',
                token:
                  'Priority emergency alert activated. A human supervisor is watching your call live right now—please state your exact location and what is happening.',
                last: true,
              }),
            );
          }
        }
        break;
      }

      case 'error': {
        console.error('[Twilio Relay] Error event:', event.description);
        break;
      }
    }
  });

  ws.on('close', () => {
    if (activeCallSid) {
      store.endCall(activeCallSid, 'Twilio phone call disconnected cleanly.');
      console.log(`[Twilio Relay] Call ended: ${activeCallSid}`);
    }
  });
}
