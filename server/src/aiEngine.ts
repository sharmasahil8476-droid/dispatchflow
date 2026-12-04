import { GoogleGenAI } from '@google/genai';
import { store } from './store.js';
import { DISPATCH_TOOLS, executeDispatchTool } from './tools.js';
import type { CallSession } from './types.js';

export interface AiTurnResult {
  replyText: string;
  latencyMs: number;
  engine: 'gemini' | 'groq' | 'demo';
}

function buildSystemInstruction(session: CallSession): string {
  const vertical = store.getVertical(session.verticalId);
  return [
    `You are ${vertical.agentName}, the real-time Voice AI Dispatcher for ${vertical.name} (${vertical.tagline}).`,
    vertical.agentPersona,
    `Caller info on the line: name="${session.callerName}", phone="${session.callerPhone}".`,
    `Available services: ${vertical.services.join(', ')}.`,
    `CRITICAL VOICE RULES:`,
    `1. Keep replies SHORT, natural, and spoken (1 to 3 concise sentences max). NEVER use markdown, bullet lists, asterisks, or emojis because your text is spoken aloud over a phone call.`,
    `2. ALWAYS use your tools before confirming availability, booking a slot, escalating an emergency, or sending SMS.`,
    `3. If the caller mentions any safety/medical/burst-pipe/fire/sparking/stuck-lift emergency, IMMEDIATELY call escalate_emergency AND create_dispatch_ticket (with urgency="emergency") AND send_sms_confirmation, then reassure them clearly with the specialist name and ETA.`,
    `4. If the caller speaks Hinglish or Hindi-mixed English, reply naturally in friendly, easy English or light Hinglish matching their vibe.`,
    `5. If you already have enough details (caller name, service, location/address) from lookup_caller_history or what they said, check slots and book right away instead of dragging out the call.`,
  ].join('\n');
}

function getGeminiModelCandidates(): string[] {
  const configured = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';
  const fallbacks = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-4-argon'];
  return Array.from(new Set([configured, ...fallbacks]));
}

function getGroqModel(): string {
  return process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
}

export function detectActiveEngine(): 'gemini' | 'groq' | 'demo' {
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.GROQ_API_KEY) return 'groq';
  return 'demo';
}

async function runGeminiTurnWithModel(
  session: CallSession,
  callerUtterance: string,
  model: string,
): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const systemInstruction = buildSystemInstruction(session);

  const geminiTools = DISPATCH_TOOLS.map((tool) => ({
    type: 'function' as const,
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
  }));

  let interaction = await ai.interactions.create({
    model,
    input: callerUtterance,
    system_instruction: systemInstruction,
    tools: geminiTools,
    ...(session.previousInteractionId
      ? { previous_interaction_id: session.previousInteractionId }
      : {}),
  });

  // Execute tool-calling loops (max 5 hops for real-time call safety)
  for (let hop = 0; hop < 5; hop += 1) {
    session.previousInteractionId = interaction.id;
    const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
    const functionCalls = steps.filter((step) => step.type === 'function_call');

    if (functionCalls.length === 0) break;

    const functionResults = [];
    for (const fc of functionCalls) {
      if (fc.type !== 'function_call') continue;
      const args = (fc.arguments && typeof fc.arguments === 'object'
        ? fc.arguments
        : {}) as Record<string, unknown>;
      const { result } = await executeDispatchTool(session.callSid, fc.name, args);
      functionResults.push({
        type: 'function_result' as const,
        name: fc.name,
        call_id: fc.id,
        result: JSON.stringify(result),
      });
    }

    interaction = await ai.interactions.create({
      model,
      previous_interaction_id: interaction.id,
      system_instruction: systemInstruction,
      tools: geminiTools,
      input: functionResults,
    });
  }

  session.previousInteractionId = interaction.id;
  return (
    interaction.output_text?.trim() ||
    'I have updated your dispatch record. Is there anything else I can help with on this call?'
  );
}

async function runGeminiTurn(session: CallSession, callerUtterance: string): Promise<string> {
  let lastError: unknown;
  for (const model of getGeminiModelCandidates()) {
    try {
      return await runGeminiTurnWithModel(session, callerUtterance, model);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[DispatchFlow] Gemini model ${model} unavailable (${msg.slice(0, 120)}); trying next candidate...`);
    }
  }
  throw lastError;
}

async function runGroqTurn(session: CallSession, callerUtterance: string): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error('GROQ_API_KEY missing');

  const openAiTools = DISPATCH_TOOLS.map((tool) => ({
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }));

  const messages: Array<Record<string, unknown>> = [
    { role: 'system', content: buildSystemInstruction(session) },
    ...session.history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: callerUtterance },
  ];

  for (let hop = 0; hop < 4; hop += 1) {
    const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: getGroqModel(),
        messages,
        tools: openAiTools,
        tool_choice: 'auto',
        temperature: 0.3,
        max_tokens: 220,
      }),
    });

    if (!resp.ok) {
      throw new Error(`Groq HTTP ${resp.status}: ${await resp.text()}`);
    }

    const data = (await resp.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            id: string;
            function: { name: string; arguments: string };
          }>;
        };
      }>;
    };

    const msg = data.choices?.[0]?.message;
    if (!msg) break;

    if (msg.tool_calls && msg.tool_calls.length > 0) {
      messages.push({
        role: 'assistant',
        content: msg.content ?? '',
        tool_calls: msg.tool_calls,
      });

      for (const tc of msg.tool_calls) {
        let parsedArgs: Record<string, unknown> = {};
        try {
          parsedArgs = JSON.parse(tc.function.arguments || '{}');
        } catch {
          parsedArgs = {};
        }
        const { result } = await executeDispatchTool(session.callSid, tc.function.name, parsedArgs);
        messages.push({
          role: 'tool',
          tool_call_id: tc.id,
          content: JSON.stringify(result),
        });
      }
      continue;
    }

    if (msg.content) return msg.content.trim();
    break;
  }

  return 'Got it—your request is logged on our dispatch board. Can I help with anything else?';
}

async function runSmartDemoTurn(session: CallSession, callerUtterance: string): Promise<string> {
  const vertical = store.getVertical(session.verticalId);
  const lower = callerUtterance.toLowerCase();

  // Always check caller profile first on the first caller turn
  if (session.history.length <= 2) {
    await executeDispatchTool(session.callSid, 'lookup_caller_history', {
      phone: session.callerPhone,
      name: session.callerName,
    });
  }

  const isEmergency = vertical.emergencyKeywords.some((kw) => lower.includes(kw)) ||
    lower.includes('urgent') ||
    lower.includes('emergency') ||
    lower.includes('help!');

  // Infer service type
  let inferredService = vertical.services[0];
  if (lower.includes('pipe') || lower.includes('plumb') || lower.includes('water')) {
    inferredService = vertical.services.find((s) => s.toLowerCase().includes('plumb')) || 'Plumbing';
  } else if (lower.includes('breaker') || lower.includes('spark') || lower.includes('electr') || lower.includes('lift') || lower.includes('elevator') || lower.includes('power')) {
    inferredService = vertical.services.find((s) => s.toLowerCase().includes('electr')) || 'Electrical';
  } else if (lower.includes('ac') || lower.includes('cooling')) {
    inferredService = 'AC Repair';
  } else if (lower.includes('fever') || lower.includes('son') || lower.includes('pediatr') || lower.includes('child')) {
    inferredService = 'Pediatrics';
  } else if (lower.includes('wifi') || lower.includes('wi-fi') || lower.includes('router') || lower.includes('internet')) {
    inferredService = 'Hostel Wi-Fi / IT';
  }

  const callerProfile = store.findCaller(session.callerPhone, session.callerName);
  const inferredLocation =
    callerUtterance.match(/(?:at|from|in)\s+([^.!?,]{4,50})/i)?.[1]?.trim() ||
    callerProfile?.address ||
    'Location verified on caller profile';

  if (isEmergency) {
    await executeDispatchTool(session.callSid, 'escalate_emergency', {
      caller_name: session.callerName,
      caller_phone: session.callerPhone,
      location: inferredLocation,
      issue_summary: callerUtterance.slice(0, 140),
      severity: 'critical',
    });
    const booked = await executeDispatchTool(session.callSid, 'create_dispatch_ticket', {
      caller_name: session.callerName,
      caller_phone: session.callerPhone,
      service_type: inferredService,
      address: inferredLocation,
      notes: callerUtterance.slice(0, 140),
      urgency: 'emergency',
    });

    const b = booked.result as { confirmation_code: string; specialist: string; eta_minutes: number };

    await executeDispatchTool(session.callSid, 'send_sms_confirmation', {
      to_phone: session.callerPhone,
      message: `PRIORITY DISPATCH ${b.confirmation_code}: ${b.specialist} en route (~${b.eta_minutes} min) to ${inferredLocation}.`,
    });

    return `I have triggered a Red Alert with our supervisor and dispatched ${b.specialist} immediately to ${inferredLocation}—ETA is about ${b.eta_minutes} minutes. Your priority code is ${b.confirmation_code}, and I just texted the confirmation to your phone. Please stay clear of the hazard until ${b.specialist} arrives!`;
  }

  const slotsRes = await executeDispatchTool(session.callSid, 'check_available_slots', {
    service_type: inferredService,
    urgency: 'normal',
  });

  const slotsPayload = slotsRes.result as {
    slots: Array<{ slot_id: string; label: string; specialist: string; eta_minutes: number }>;
  };
  const topSlot = slotsPayload.slots?.[0];

  const wantsBooking =
    lower.includes('book') ||
    lower.includes('slot') ||
    lower.includes('available') ||
    lower.includes('check') ||
    lower.includes('yes') ||
    lower.includes('confirm') ||
    lower.includes('nahi kar raha') ||
    lower.includes('dead');

  if (topSlot && wantsBooking) {
    const booked = await executeDispatchTool(session.callSid, 'create_dispatch_ticket', {
      caller_name: session.callerName,
      caller_phone: session.callerPhone,
      service_type: inferredService,
      slot_id: topSlot.slot_id,
      address: inferredLocation,
      notes: callerUtterance.slice(0, 140),
      urgency: 'normal',
    });
    const b = booked.result as { confirmation_code: string; specialist: string; slot_label: string };

    await executeDispatchTool(session.callSid, 'send_sms_confirmation', {
      to_phone: session.callerPhone,
      message: `DispatchFlow Confirmed ${b.confirmation_code}: ${inferredService} (${b.slot_label}) with ${b.specialist}.`,
    });

    const isHinglish = lower.includes('mera') || lower.includes('kya') || lower.includes('nahi') || lower.includes('aaj');
    if (isHinglish) {
      return `Bilkul ${session.callerName.split(' ')[0]} ji! Maine ${inferredService} ke liye ${b.slot_label} book kar diya hai ${b.specialist} ke saath. Aapka confirmation code ${b.confirmation_code} hai aur SMS bhej diya gaya hai. Aur koi help chahiye?`;
    }
    return `You are all set, ${session.callerName.split(' ')[0]}! I booked ${inferredService} for ${b.slot_label} with ${b.specialist}. Your confirmation code is ${b.confirmation_code}, and I just sent the SMS summary to your phone.`;
  }

  return `I checked live availability for ${inferredService} and our earliest slot is ${topSlot?.label ?? 'within 30 minutes'}. Would you like me to lock that in and text you the confirmation code?`;
}

export async function processCallerTurn(
  callSid: string,
  callerUtterance: string,
): Promise<AiTurnResult> {
  const session = store.getCall(callSid);
  if (!session) {
    return {
      replyText: 'Sorry, I lost track of your call session. Please try calling again.',
      latencyMs: 1,
      engine: 'demo',
    };
  }

  store.setSpeakingState(callSid, 'thinking');
  store.appendTranscript(callSid, { role: 'caller', text: callerUtterance });

  const start = Date.now();
  let replyText = '';
  let engine: 'gemini' | 'groq' | 'demo' = detectActiveEngine();

  try {
    if (engine === 'gemini') {
      replyText = await runGeminiTurn(session, callerUtterance);
    } else if (engine === 'groq') {
      replyText = await runGroqTurn(session, callerUtterance);
    } else {
      replyText = await runSmartDemoTurn(session, callerUtterance);
    }
  } catch (primaryErr) {
    console.error(`[DispatchFlow] Primary engine (${engine}) failed:`, primaryErr);
    if (engine === 'gemini' && process.env.GROQ_API_KEY) {
      try {
        engine = 'groq';
        replyText = await runGroqTurn(session, callerUtterance);
      } catch (fallbackErr) {
        console.error('[DispatchFlow] Groq fallback failed:', fallbackErr);
        engine = 'demo';
        replyText = await runSmartDemoTurn(session, callerUtterance);
      }
    } else {
      engine = 'demo';
      replyText = await runSmartDemoTurn(session, callerUtterance);
    }
  }

  const latencyMs = Math.max(1, Date.now() - start);
  session.engineUsed = engine;
  session.history.push({ role: 'user', content: callerUtterance });
  session.history.push({ role: 'assistant', content: replyText });
  store.setSpeakingState(callSid, 'agent_speaking');
  store.appendTranscript(callSid, {
    role: 'agent',
    text: replyText,
    latencyMs,
    engine,
  });

  return { replyText, latencyMs, engine };
}
