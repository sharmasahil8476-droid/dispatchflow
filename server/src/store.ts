import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type {
  CallSession,
  CallerRecord,
  DashboardSnapshot,
  DispatchTicket,
  EmergencyAlert,
  SmsRecord,
  Specialist,
  SystemCapabilities,
  TimeSlot,
  TranscriptEntry,
  VerticalConfig,
  VerticalId,
} from './types.js';

export const VERTICALS: VerticalConfig[] = [
  {
    id: 'swiftfix',
    name: 'SwiftFix Field Dispatch',
    tagline: '24/7 Home, AC, Plumbing & Electrical Emergency Routing',
    badge: 'FIELD OPS',
    welcomeGreeting:
      'Hi, thanks for calling SwiftFix Dispatch! I am Maya, your live AI dispatcher. Tell me what went wrong or if this is an emergency, and I will get a technician booked right away.',
    agentName: 'Maya',
    agentPersona:
      'Calm, warm, crisp field-service dispatcher for SwiftFix. Understands English and Hinglish naturally. Speaks in short, clear spoken sentences (max 2-3 sentences per turn) suitable for a live phone call—no markdown, no bullet lists, no emojis.',
    emergencyKeywords: ['burst pipe', 'flooding', 'gas leak', 'sparking', 'fire', 'short circuit', 'smoke', 'shock'],
    services: ['AC Repair', 'Plumbing', 'Electrical', 'Appliance'],
    samplePrompts: [
      {
        label: 'Burst Pipe Emergency',
        tag: 'EMERGENCY',
        callerName: 'Rohan Mehta',
        callerPhone: '+919820112233',
        utterance:
          'Hello! My kitchen water pipe just burst and water is flooding the entire floor at Flat 402, Indiranagar. Please send someone urgently!',
      },
      {
        label: 'Hinglish AC Repair Booking',
        tag: 'HINGLISH',
        callerName: 'Priya Sharma',
        callerPhone: '+919876543210',
        utterance:
          'Hi, mera bedroom AC cooling nahi kar raha hai. Kya aaj evening ka koi slot available hai? Main Sector 18 Noida se bol rahi hoon.',
      },
      {
        label: 'Mid-Sentence Interrupt Switch',
        tag: 'BARGE-IN',
        callerName: 'Arjun Nair',
        callerPhone: '+919811004455',
        utterance:
          'Actually wait—forget plumbing, the main breaker box is sparking lightly! Check who is closest for electrical inspection today.',
      },
    ],
  },
  {
    id: 'medpulse',
    name: 'MedPulse Urgent Care',
    tagline: 'Voice-First Patient Triage, Doctor Scheduling & Escalation',
    badge: 'HEALTHCARE',
    welcomeGreeting:
      'Hello, you have reached MedPulse Urgent Care. I am Dr. Desk AI. Tell me your symptoms or which specialist you need, and press 1 at any time if this is a medical emergency.',
    agentName: 'Aria',
    agentPersona:
      'Empathetic, calm clinic triage coordinator for MedPulse Urgent Care. Never prescribes medication; escalates chest pain, severe breathing trouble, or heavy bleeding immediately while booking routine appointments smoothly. Speaks concisely for phone audio—no markdown.',
    emergencyKeywords: ['chest pain', 'cant breathe', 'unconscious', 'stroke', 'heavy bleeding', 'seizure'],
    services: ['General Physician', 'Pediatrics', 'Orthopedics', 'Diagnostics'],
    samplePrompts: [
      {
        label: 'Urgent Fever & Doctor Slot',
        tag: 'BOOKING',
        callerName: 'Ananya Verma',
        callerPhone: '+919845001122',
        utterance:
          'Hi, my son has had a 101 fever since morning. Can we book a Pediatrics slot this afternoon? My name is Ananya Verma.',
      },
      {
        label: 'Critical Chest Pain Escalation',
        tag: 'RED ALERT',
        callerName: 'Vikram Rao',
        callerPhone: '+919833221100',
        utterance:
          'My father is having sharp chest pain and sweating right now at 14 MG Road. Please connect an emergency team immediately!',
      },
    ],
  },
  {
    id: 'campushub',
    name: 'CampusHub Hostel & IT Ops',
    tagline: '24/7 University Hostel Maintenance, Wi-Fi & Safety Hotline',
    badge: 'CAMPUS OPS',
    welcomeGreeting:
      'Hey! Welcome to CampusHub 24/7 Operations. Tell me your hostel block and issue—whether it is Wi-Fi, power, water, or an urgent safety concern—and I will dispatch a crew right now.',
    agentName: 'Nova',
    agentPersona:
      'Friendly, efficient campus operations dispatcher for university students. Speaks casually yet clearly, resolves hostel/IT tickets fast, and escalates safety or fire incidents immediately. Short spoken replies—no markdown.',
    emergencyKeywords: ['fire', 'elevator stuck', 'lift stuck', 'lockout', 'medical', 'harassment', 'power outage'],
    services: ['Hostel Wi-Fi / IT', 'Electrical / Power', 'Water & Plumbing', 'Room Maintenance'],
    samplePrompts: [
      {
        label: 'Hostel Wi-Fi Down Before Exam',
        tag: 'IT TICKET',
        callerName: 'Kabir Joshi',
        callerPhone: '+919900112244',
        utterance:
          'Hey, the Wi-Fi router on 3rd floor Block B Hostel has been dead for an hour and we have an online exam tonight. Can IT check today?',
      },
      {
        label: 'Lift Stuck Emergency',
        tag: 'CRITICAL',
        callerName: 'Sneha Kulkarni',
        callerPhone: '+919867554433',
        utterance:
          'Help! Two students are stuck inside the East Wing hostel elevator right now and the alarm is ringing!',
      },
    ],
  },
];

const INITIAL_CALLERS: CallerRecord[] = [
  {
    phone: '+919876543210',
    name: 'Priya Sharma',
    tier: 'VIP',
    address: 'Tower C, Flat 904, Sector 18, Noida',
    pastJobs: [
      { date: '2026-09-14', service: 'AC Repair', outcome: 'Gas refill & coil cleaning completed' },
    ],
  },
  {
    phone: '+919820112233',
    name: 'Rohan Mehta',
    tier: 'Returning',
    address: 'Flat 402, 12th Main, Indiranagar, Bengaluru',
    pastJobs: [
      { date: '2026-06-03', service: 'Plumbing', outcome: 'Bathroom mixer valve replaced' },
    ],
  },
  {
    phone: '+919845001122',
    name: 'Ananya Verma',
    tier: 'Returning',
    address: '22 Parkview Residency, Koramangala',
    pastJobs: [
      { date: '2026-10-10', service: 'Pediatrics', outcome: 'Annual wellness checkup' },
    ],
  },
  {
    phone: '+919900112244',
    name: 'Kabir Joshi',
    tier: 'Returning',
    address: 'Block B Hostel, Room 312',
    pastJobs: [
      { date: '2026-11-02', service: 'Hostel Wi-Fi / IT', outcome: 'LAN port re-crimped' },
    ],
  },
];

function createSeedSpecialists(): Specialist[] {
  return [
    { id: 'sp-sf-1', verticalId: 'swiftfix', name: 'Rajesh Kumar', role: 'Senior HVAC & AC Tech', zone: 'Sector 18 / Central', status: 'available', rating: 4.9, etaMinutes: 22 },
    { id: 'sp-sf-2', verticalId: 'swiftfix', name: 'Deepak Yadav', role: 'Master Plumber (Emergency)', zone: 'Indiranagar / East', status: 'available', rating: 4.8, etaMinutes: 14 },
    { id: 'sp-sf-3', verticalId: 'swiftfix', name: 'Imran Siddiqui', role: 'Certified Electrician', zone: 'Koramangala / South', status: 'available', rating: 4.9, etaMinutes: 18 },
    { id: 'sp-mp-1', verticalId: 'medpulse', name: 'Dr. Meera Iyer', role: 'Senior Pediatrician', zone: 'Wing A — Room 204', status: 'available', rating: 4.9, etaMinutes: 10 },
    { id: 'sp-mp-2', verticalId: 'medpulse', name: 'Dr. Siddharth Sen', role: 'General Physician', zone: 'Wing B — Room 108', status: 'available', rating: 4.8, etaMinutes: 15 },
    { id: 'sp-mp-3', verticalId: 'medpulse', name: 'Rapid ER Triage Team', role: 'Emergency Cardiac & Trauma', zone: 'Ambulance Bay 1', status: 'available', rating: 5.0, etaMinutes: 6 },
    { id: 'sp-ch-1', verticalId: 'campushub', name: 'Suresh Nair', role: 'Network & Wi-Fi Engineer', zone: 'Academic & Hostel Blocks', status: 'available', rating: 4.8, etaMinutes: 12 },
    { id: 'sp-ch-2', verticalId: 'campushub', name: 'Manoj Tiwari', role: 'Campus Electrical & Lift Ops', zone: 'East Wing Control Room', status: 'available', rating: 4.9, etaMinutes: 5 },
  ];
}

function createSeedSlots(): TimeSlot[] {
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
  return [
    { id: 'slot-sf-1', verticalId: 'swiftfix', label: 'Today 4:00 PM - 5:30 PM', date: today, window: '16:00-17:30', serviceType: 'AC Repair', specialistId: 'sp-sf-1', available: true },
    { id: 'slot-sf-2', verticalId: 'swiftfix', label: 'Today 6:00 PM - 7:30 PM', date: today, window: '18:00-19:30', serviceType: 'AC Repair', specialistId: 'sp-sf-1', available: true },
    { id: 'slot-sf-3', verticalId: 'swiftfix', label: 'Immediate Express (20 min ETA)', date: today, window: 'EXPRESS', serviceType: 'Plumbing', specialistId: 'sp-sf-2', available: true },
    { id: 'slot-sf-4', verticalId: 'swiftfix', label: 'Today 5:00 PM - 6:30 PM', date: today, window: '17:00-18:30', serviceType: 'Electrical', specialistId: 'sp-sf-3', available: true },
    { id: 'slot-sf-5', verticalId: 'swiftfix', label: 'Tomorrow 10:00 AM - 11:30 AM', date: tomorrow, window: '10:00-11:30', serviceType: 'Appliance', specialistId: 'sp-sf-1', available: true },
    { id: 'slot-mp-1', verticalId: 'medpulse', label: 'Today 3:30 PM (Dr. Meera Iyer)', date: today, window: '15:30', serviceType: 'Pediatrics', specialistId: 'sp-mp-1', available: true },
    { id: 'slot-mp-2', verticalId: 'medpulse', label: 'Today 5:00 PM (Dr. Meera Iyer)', date: today, window: '17:00', serviceType: 'Pediatrics', specialistId: 'sp-mp-1', available: true },
    { id: 'slot-mp-3', verticalId: 'medpulse', label: 'Today 4:15 PM (Dr. Siddharth Sen)', date: today, window: '16:15', serviceType: 'General Physician', specialistId: 'sp-mp-2', available: true },
    { id: 'slot-ch-1', verticalId: 'campushub', label: 'Today Within 30 Mins (IT Crew)', date: today, window: 'EXPRESS-30M', serviceType: 'Hostel Wi-Fi / IT', specialistId: 'sp-ch-1', available: true },
    { id: 'slot-ch-2', verticalId: 'campushub', label: 'Today 6:30 PM (Hostel Maintenance)', date: today, window: '18:30', serviceType: 'Room Maintenance', specialistId: 'sp-ch-2', available: true },
    { id: 'slot-ch-3', verticalId: 'campushub', label: 'Immediate Campus Crew (10 min)', date: today, window: 'EXPRESS-10M', serviceType: 'Electrical / Power', specialistId: 'sp-ch-2', available: true },
  ];
}

class DispatchStore {
  public activeVerticalId: VerticalId = 'swiftfix';
  public specialists: Specialist[] = createSeedSpecialists();
  public slots: TimeSlot[] = createSeedSlots();
  public callers: CallerRecord[] = [...INITIAL_CALLERS];
  public tickets: DispatchTicket[] = [];
  public alerts: EmergencyAlert[] = [];
  public smsLog: SmsRecord[] = [];
  public calls: Map<string, CallSession> = new Map();
  private listeners: Set<() => void> = new Set();
  private persistPath: string;

  constructor() {
    const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    this.persistPath = path.join(serverRoot, 'data', 'runtime-state.json');
    this.loadPersisted();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public notify(): void {
    this.savePersisted();
    for (const fn of this.listeners) {
      fn();
    }
  }

  public getVertical(id: VerticalId = this.activeVerticalId): VerticalConfig {
    return VERTICALS.find((v) => v.id === id) ?? VERTICALS[0];
  }

  public setActiveVertical(id: VerticalId): void {
    if (VERTICALS.some((v) => v.id === id)) {
      this.activeVerticalId = id;
      this.notify();
    }
  }

  public createCall(params: {
    callSid?: string;
    verticalId?: VerticalId;
    source: 'twilio_phone' | 'web_simulator';
    callerPhone: string;
    callerName?: string;
    engineUsed: string;
  }): CallSession {
    const callSid = params.callSid || `SIM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const vertical = this.getVertical(params.verticalId ?? this.activeVerticalId);
    const knownCaller = this.findCaller(params.callerPhone, params.callerName);

    const session: CallSession = {
      callSid,
      verticalId: vertical.id,
      source: params.source,
      callerPhone: params.callerPhone || '+919800000000',
      callerName: params.callerName || knownCaller?.name || 'Incoming Caller',
      status: 'active',
      speakingState: 'agent_speaking',
      startedAt: new Date().toISOString(),
      interruptCount: 0,
      dtmfDigits: [],
      engineUsed: params.engineUsed,
      history: [{ role: 'assistant', content: vertical.welcomeGreeting }],
      transcript: [
        {
          id: crypto.randomUUID(),
          callSid,
          role: 'agent',
          text: vertical.welcomeGreeting,
          timestamp: new Date().toISOString(),
          engine: params.engineUsed,
        },
      ],
    };

    this.calls.set(callSid, session);
    this.notify();
    return session;
  }

  public getCall(callSid: string): CallSession | undefined {
    return this.calls.get(callSid);
  }

  public appendTranscript(callSid: string, entry: Omit<TranscriptEntry, 'id' | 'callSid' | 'timestamp'>): TranscriptEntry | undefined {
    const session = this.calls.get(callSid);
    if (!session) return undefined;
    const fullEntry: TranscriptEntry = {
      id: crypto.randomUUID(),
      callSid,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    session.transcript.push(fullEntry);
    this.notify();
    return fullEntry;
  }

  public markInterrupt(callSid: string, utteranceUntilInterrupt?: string): void {
    const session = this.calls.get(callSid);
    if (!session) return;
    session.interruptCount += 1;
    session.speakingState = 'caller_speaking';
    for (let i = session.transcript.length - 1; i >= 0; i -= 1) {
      if (session.transcript[i].role === 'agent') {
        session.transcript[i].interrupted = true;
        break;
      }
    }
    session.transcript.push({
      id: crypto.randomUUID(),
      callSid,
      role: 'system',
      text: utteranceUntilInterrupt
        ? `Caller interrupted mid-sentence (heard up to: "${utteranceUntilInterrupt}")`
        : 'Caller barge-in detected — agent audio halted immediately',
      timestamp: new Date().toISOString(),
    });
    this.notify();
  }

  public recordDtmf(callSid: string, digit: string): void {
    const session = this.calls.get(callSid);
    if (!session) return;
    session.dtmfDigits.push(digit);
    session.transcript.push({
      id: crypto.randomUUID(),
      callSid,
      role: 'system',
      text: `Keypad tone (DTMF) received: [ ${digit} ]`,
      timestamp: new Date().toISOString(),
    });
    this.notify();
  }

  public setSpeakingState(callSid: string, speakingState: CallSession['speakingState']): void {
    const session = this.calls.get(callSid);
    if (!session) return;
    session.speakingState = speakingState;
    this.notify();
  }

  public endCall(callSid: string, summary?: string): void {
    const session = this.calls.get(callSid);
    if (!session) return;
    session.status = 'ended';
    session.speakingState = 'idle';
    session.endedAt = new Date().toISOString();
    if (summary) session.summary = summary;
    this.notify();
  }

  public findCaller(phone?: string, name?: string): CallerRecord | undefined {
    const cleanPhone = (phone || '').replace(/\D/g, '');
    const cleanName = (name || '').trim().toLowerCase();
    return this.callers.find((c) => {
      if (cleanPhone && c.phone.replace(/\D/g, '').endsWith(cleanPhone.slice(-10))) return true;
      if (cleanName && c.name.toLowerCase().includes(cleanName)) return true;
      return false;
    });
  }

  public acknowledgeAlert(alertId: string): boolean {
    const alert = this.alerts.find((a) => a.id === alertId);
    if (!alert) return false;
    alert.acknowledged = true;
    this.notify();
    return true;
  }

  public updateTicketStatus(ticketId: string, status: DispatchTicket['status']): boolean {
    const ticket = this.tickets.find((t) => t.id === ticketId);
    if (!ticket) return false;
    ticket.status = status;
    this.notify();
    return true;
  }

  public resetDemoData(): void {
    this.specialists = createSeedSpecialists();
    this.slots = createSeedSlots();
    this.tickets = [];
    this.alerts = [];
    this.smsLog = [];
    this.calls.clear();
    this.notify();
  }

  public getSnapshot(capabilities: SystemCapabilities): DashboardSnapshot {
    const callsList = Array.from(this.calls.values()).sort(
      (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
    );

    const latencies: number[] = [];
    let totalInterruptsHandled = 0;
    for (const c of callsList) {
      totalInterruptsHandled += c.interruptCount;
      for (const t of c.transcript) {
        if (typeof t.latencyMs === 'number') latencies.push(t.latencyMs);
      }
    }

    const avgLatencyMs =
      latencies.length > 0
        ? Math.round(latencies.reduce((acc, n) => acc + n, 0) / latencies.length)
        : 0;

    return {
      activeVerticalId: this.activeVerticalId,
      verticals: VERTICALS,
      capabilities,
      specialists: this.specialists,
      slots: this.slots,
      tickets: this.tickets,
      alerts: this.alerts,
      smsLog: this.smsLog,
      calls: callsList,
      metrics: {
        totalCalls: callsList.length,
        activeCalls: callsList.filter((c) => c.status === 'active').length,
        ticketsBooked: this.tickets.length,
        emergenciesHandled: this.alerts.length,
        avgLatencyMs,
        totalInterruptsHandled,
      },
    };
  }

  private savePersisted(): void {
    try {
      const dir = path.dirname(this.persistPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const payload = {
        activeVerticalId: this.activeVerticalId,
        tickets: this.tickets,
        alerts: this.alerts,
        smsLog: this.smsLog,
      };
      fs.writeFileSync(this.persistPath, JSON.stringify(payload, null, 2), 'utf8');
    } catch {
      // Persistence is best-effort for demo speed
    }
  }

  private loadPersisted(): void {
    try {
      if (!fs.existsSync(this.persistPath)) return;
      const raw = JSON.parse(fs.readFileSync(this.persistPath, 'utf8'));
      if (raw.activeVerticalId && VERTICALS.some((v) => v.id === raw.activeVerticalId)) {
        this.activeVerticalId = raw.activeVerticalId;
      }
      if (Array.isArray(raw.tickets)) this.tickets = raw.tickets;
      if (Array.isArray(raw.alerts)) this.alerts = raw.alerts;
      if (Array.isArray(raw.smsLog)) this.smsLog = raw.smsLog;
    } catch {
      // Ignore corrupt local state
    }
  }
}

export const store = new DispatchStore();
