import crypto from 'node:crypto';
import twilio from 'twilio';
import { store } from './store.js';
import type { DispatchTicket, EmergencyAlert, SmsRecord, ToolTrace, UrgencyLevel } from './types.js';

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, unknown>;
    required: string[];
  };
}

export const DISPATCH_TOOLS: ToolDefinition[] = [
  {
    name: 'lookup_caller_history',
    description:
      'Look up a caller by phone number or name to retrieve their saved address, VIP tier, and past service jobs.',
    parameters: {
      type: 'object',
      properties: {
        phone: { type: 'string', description: 'Caller phone number if known.' },
        name: { type: 'string', description: 'Caller full or first name if spoken.' },
      },
      required: [],
    },
  },
  {
    name: 'check_available_slots',
    description:
      'Check live available technician, doctor, or crew time slots for a requested service type and urgency level.',
    parameters: {
      type: 'object',
      properties: {
        service_type: {
          type: 'string',
          description: 'Service category requested (e.g. AC Repair, Plumbing, Electrical, Pediatrics, Hostel Wi-Fi / IT).',
        },
        urgency: {
          type: 'string',
          enum: ['normal', 'high', 'emergency'],
          description: 'Urgency level of the issue.',
        },
      },
      required: ['service_type'],
    },
  },
  {
    name: 'create_dispatch_ticket',
    description:
      'Reserve a live time slot, assign an available technician/specialist, and create a confirmed dispatch ticket on Mission Control.',
    parameters: {
      type: 'object',
      properties: {
        caller_name: { type: 'string', description: 'Caller name.' },
        caller_phone: { type: 'string', description: 'Caller phone number.' },
        service_type: { type: 'string', description: 'Type of service needed.' },
        slot_id: { type: 'string', description: 'Slot ID returned from check_available_slots (or empty to auto-assign earliest).' },
        address: { type: 'string', description: 'Exact address, flat/room number, or location.' },
        notes: { type: 'string', description: 'Concise summary of the caller issue.' },
        urgency: { type: 'string', enum: ['normal', 'high', 'emergency'], description: 'Urgency level.' },
      },
      required: ['caller_name', 'service_type', 'address', 'notes'],
    },
  },
  {
    name: 'escalate_emergency',
    description:
      'Trigger an immediate RED ALERT on Mission Control for safety, fire, gas leak, burst pipe flooding, stuck elevator, or medical emergencies.',
    parameters: {
      type: 'object',
      properties: {
        caller_name: { type: 'string', description: 'Caller name (or Unknown Caller).' },
        caller_phone: { type: 'string', description: 'Caller phone number.' },
        location: { type: 'string', description: 'Exact street address, building, flat, or hostel block.' },
        issue_summary: { type: 'string', description: 'Brief urgent summary for the human rapid-response crew.' },
        severity: { type: 'string', enum: ['high', 'critical'], description: 'Severity level.' },
      },
      required: ['location', 'issue_summary', 'severity'],
    },
  },
  {
    name: 'send_sms_confirmation',
    description:
      'Send an instant SMS confirmation to the caller with their confirmation code, assigned specialist, and arrival window.',
    parameters: {
      type: 'object',
      properties: {
        to_phone: { type: 'string', description: 'Recipient phone number in E.164 format if available.' },
        message: { type: 'string', description: 'Short SMS message (under 160 characters).' },
      },
      required: ['to_phone', 'message'],
    },
  },
];

export async function executeDispatchTool(
  callSid: string,
  toolName: string,
  rawArgs: Record<string, unknown>,
): Promise<{ result: unknown; trace: ToolTrace }> {
  const start = Date.now();
  const session = store.getCall(callSid);
  const verticalId = session?.verticalId ?? store.activeVerticalId;
  let result: unknown;

  switch (toolName) {
    case 'lookup_caller_history': {
      const phone = String(rawArgs.phone || session?.callerPhone || '');
      const name = String(rawArgs.name || session?.callerName || '');
      const found = store.findCaller(phone, name);
      if (found) {
        if (session) {
          session.callerName = found.name;
          session.callerPhone = found.phone;
        }
        result = { found: true, caller: found };
      } else {
        result = { found: false, message: 'First-time caller. Please ask for name and address.' };
      }
      break;
    }

    case 'check_available_slots': {
      const serviceQuery = String(rawArgs.service_type || '').toLowerCase();
      const verticalSlots = store.slots.filter((s) => s.verticalId === verticalId && s.available);
      const exactMatches = verticalSlots.filter(
        (s) =>
          s.serviceType.toLowerCase().includes(serviceQuery) ||
          serviceQuery.includes(s.serviceType.toLowerCase().split(' ')[0]),
      );
      const chosen = exactMatches.length > 0 ? exactMatches : verticalSlots;
      result = {
        vertical: verticalId,
        available_count: chosen.length,
        slots: chosen.slice(0, 4).map((slot) => {
          const sp = store.specialists.find((item) => item.id === slot.specialistId);
          return {
            slot_id: slot.id,
            label: slot.label,
            service_type: slot.serviceType,
            specialist: sp?.name ?? 'On-Duty Specialist',
            eta_minutes: sp?.etaMinutes ?? 20,
          };
        }),
      };
      break;
    }

    case 'create_dispatch_ticket': {
      const serviceType = String(rawArgs.service_type || 'General Service');
      const requestedSlotId = String(rawArgs.slot_id || '');
      const urgency = (['normal', 'high', 'emergency'].includes(String(rawArgs.urgency))
        ? String(rawArgs.urgency)
        : 'normal') as UrgencyLevel;

      let slot = store.slots.find(
        (s) => s.id === requestedSlotId && s.verticalId === verticalId && s.available,
      );
      if (!slot) {
        slot =
          store.slots.find(
            (s) =>
              s.verticalId === verticalId &&
              s.available &&
              s.serviceType.toLowerCase().includes(serviceType.toLowerCase().split(' ')[0]),
          ) || store.slots.find((s) => s.verticalId === verticalId && s.available);
      }

      const specialist =
        store.specialists.find((sp) => sp.id === slot?.specialistId) ||
        store.specialists.find((sp) => sp.verticalId === verticalId);

      if (slot) slot.available = false;
      if (specialist) {
        specialist.status = urgency === 'emergency' ? 'priority_dispatch' : 'on_job';
      }

      const confirmationCode = `DF-${Math.floor(1000 + Math.random() * 9000)}`;
      const callerName = String(rawArgs.caller_name || session?.callerName || 'Caller');
      const callerPhone = String(rawArgs.caller_phone || session?.callerPhone || '+919800000000');

      const ticket: DispatchTicket = {
        id: crypto.randomUUID(),
        confirmationCode,
        verticalId,
        callSid,
        callerName,
        callerPhone,
        serviceType: slot?.serviceType || serviceType,
        slotId: slot?.id || 'EXPRESS',
        slotLabel: slot?.label || 'Immediate Priority Dispatch',
        specialistName: specialist?.name || 'On-Duty Specialist',
        address: String(rawArgs.address || 'Address confirmed on call'),
        notes: String(rawArgs.notes || 'Voice AI dispatch booking'),
        urgency,
        status: urgency === 'emergency' ? 'escalated' : 'dispatched',
        createdAt: new Date().toISOString(),
      };

      store.tickets.unshift(ticket);
      if (session) session.callerName = callerName;
      store.notify();

      result = {
        booked: true,
        confirmation_code: confirmationCode,
        specialist: ticket.specialistName,
        eta_minutes: specialist?.etaMinutes ?? 20,
        slot_label: ticket.slotLabel,
      };
      break;
    }

    case 'escalate_emergency': {
      const severity = rawArgs.severity === 'high' ? 'high' : 'critical';
      const alert: EmergencyAlert = {
        id: crypto.randomUUID(),
        verticalId,
        callSid,
        callerName: String(rawArgs.caller_name || session?.callerName || 'Urgent Caller'),
        callerPhone: String(rawArgs.caller_phone || session?.callerPhone || '+919800000000'),
        location: String(rawArgs.location || 'Location pending confirmation'),
        issueSummary: String(rawArgs.issue_summary || 'Emergency escalation triggered on call'),
        severity,
        acknowledged: false,
        createdAt: new Date().toISOString(),
      };

      const prioritySpecialist = store.specialists.find((sp) => sp.verticalId === verticalId);
      if (prioritySpecialist) prioritySpecialist.status = 'priority_dispatch';

      store.alerts.unshift(alert);
      store.notify();

      result = {
        escalated: true,
        alert_id: alert.id,
        rapid_response_unit: prioritySpecialist?.name ?? 'Emergency Response Lead',
        eta_minutes: prioritySpecialist?.etaMinutes ?? 8,
        status: 'Mission Control RED ALERT triggered and human supervisor notified.',
      };
      break;
    }

    case 'send_sms_confirmation': {
      const toPhone = String(rawArgs.to_phone || session?.callerPhone || '+919800000000');
      const message = String(rawArgs.message || 'Your DispatchFlow booking is confirmed.');
      const accountSid = process.env.TWILIO_ACCOUNT_SID;
      const authToken = process.env.TWILIO_AUTH_TOKEN;
      const fromNumber = process.env.TWILIO_PHONE_NUMBER;

      let smsRecord: SmsRecord;
      if (accountSid && authToken && fromNumber && toPhone.startsWith('+')) {
        try {
          const client = twilio(accountSid, authToken);
          const sent = await client.messages.create({
            body: message,
            from: fromNumber,
            to: toPhone,
          });
          smsRecord = {
            id: crypto.randomUUID(),
            to: toPhone,
            message,
            mode: 'twilio_live',
            sid: sent.sid,
            sentAt: new Date().toISOString(),
          };
        } catch (err) {
          smsRecord = {
            id: crypto.randomUUID(),
            to: toPhone,
            message: `${message} (SMS fallback logged: ${err instanceof Error ? err.message : 'trial restriction'})`,
            mode: 'simulated',
            sentAt: new Date().toISOString(),
          };
        }
      } else {
        smsRecord = {
          id: crypto.randomUUID(),
          to: toPhone,
          message,
          mode: 'simulated',
          sentAt: new Date().toISOString(),
        };
      }

      store.smsLog.unshift(smsRecord);
      store.notify();
      result = { sent: true, mode: smsRecord.mode, to: toPhone };
      break;
    }

    default:
      result = { error: `Unknown tool: ${toolName}` };
  }

  const durationMs = Math.max(1, Date.now() - start);
  const trace: ToolTrace = {
    id: crypto.randomUUID(),
    callSid,
    toolName,
    args: rawArgs,
    result,
    durationMs,
    timestamp: new Date().toISOString(),
  };

  store.appendTranscript(callSid, {
    role: 'tool',
    text: `${toolName}(${JSON.stringify(rawArgs)})`,
    toolTrace: trace,
    latencyMs: durationMs,
  });

  return { result, trace };
}
