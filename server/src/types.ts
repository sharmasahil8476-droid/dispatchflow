export type VerticalId = 'swiftfix' | 'medpulse' | 'campushub';

export type UrgencyLevel = 'normal' | 'high' | 'emergency';

export type TicketStatus = 'dispatched' | 'en_route' | 'resolved' | 'escalated';

export interface VerticalConfig {
  id: VerticalId;
  name: string;
  tagline: string;
  badge: string;
  welcomeGreeting: string;
  agentName: string;
  agentPersona: string;
  emergencyKeywords: string[];
  services: string[];
  samplePrompts: Array<{
    label: string;
    tag: string;
    callerName: string;
    callerPhone: string;
    utterance: string;
  }>;
}

export interface Specialist {
  id: string;
  verticalId: VerticalId;
  name: string;
  role: string;
  zone: string;
  status: 'available' | 'on_job' | 'priority_dispatch';
  rating: number;
  etaMinutes: number;
}

export interface TimeSlot {
  id: string;
  verticalId: VerticalId;
  label: string;
  date: string;
  window: string;
  serviceType: string;
  specialistId: string;
  available: boolean;
}

export interface CallerRecord {
  phone: string;
  name: string;
  tier: 'VIP' | 'Returning' | 'New';
  address: string;
  pastJobs: Array<{
    date: string;
    service: string;
    outcome: string;
  }>;
}

export interface DispatchTicket {
  id: string;
  confirmationCode: string;
  verticalId: VerticalId;
  callSid: string;
  callerName: string;
  callerPhone: string;
  serviceType: string;
  slotId: string;
  slotLabel: string;
  specialistName: string;
  address: string;
  notes: string;
  urgency: UrgencyLevel;
  status: TicketStatus;
  createdAt: string;
}

export interface EmergencyAlert {
  id: string;
  verticalId: VerticalId;
  callSid: string;
  callerName: string;
  callerPhone: string;
  location: string;
  issueSummary: string;
  severity: 'critical' | 'high';
  acknowledged: boolean;
  createdAt: string;
}

export interface SmsRecord {
  id: string;
  to: string;
  message: string;
  mode: 'twilio_live' | 'simulated';
  sid?: string;
  sentAt: string;
}

export interface ToolTrace {
  id: string;
  callSid: string;
  toolName: string;
  args: Record<string, unknown>;
  result: unknown;
  durationMs: number;
  timestamp: string;
}

export interface TranscriptEntry {
  id: string;
  callSid: string;
  role: 'caller' | 'agent' | 'system' | 'tool';
  text: string;
  timestamp: string;
  interrupted?: boolean;
  latencyMs?: number;
  engine?: string;
  toolTrace?: ToolTrace;
}

export interface CallSession {
  callSid: string;
  verticalId: VerticalId;
  source: 'twilio_phone' | 'web_simulator';
  callerPhone: string;
  callerName: string;
  status: 'active' | 'ended';
  speakingState: 'idle' | 'caller_speaking' | 'thinking' | 'agent_speaking';
  startedAt: string;
  endedAt?: string;
  interruptCount: number;
  dtmfDigits: string[];
  engineUsed: string;
  previousInteractionId?: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  transcript: TranscriptEntry[];
  summary?: string;
}

export interface SystemCapabilities {
  activeEngine: 'gemini' | 'groq' | 'demo';
  geminiConfigured: boolean;
  geminiModel: string;
  groqConfigured: boolean;
  twilioConfigured: boolean;
  twilioPhoneNumber: string;
  twimlWebhookUrl: string;
  twilioWsUrl: string;
}

export interface DashboardSnapshot {
  activeVerticalId: VerticalId;
  verticals: VerticalConfig[];
  capabilities: SystemCapabilities;
  specialists: Specialist[];
  slots: TimeSlot[];
  tickets: DispatchTicket[];
  alerts: EmergencyAlert[];
  smsLog: SmsRecord[];
  calls: CallSession[];
  metrics: {
    totalCalls: number;
    activeCalls: number;
    ticketsBooked: number;
    emergenciesHandled: number;
    avgLatencyMs: number;
    totalInterruptsHandled: number;
  };
}
