import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Cpu,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Radio,
  RotateCcw,
  Send,
  ShieldAlert,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import type { CallSession, DashboardSnapshot, DispatchTicket, VerticalId } from '../types';

interface MissionControlProps {
  snapshot: DashboardSnapshot;
  apiBase: string;
}

const WAVE_HEIGHTS = [10, 18, 28, 36, 22, 34, 16, 30, 38, 24, 14, 28, 34, 18, 12];

export const MissionControl: React.FC<MissionControlProps> = ({ snapshot, apiBase }) => {
  const [selectedCallSid, setSelectedCallSid] = useState<string | null>(null);
  const [callerName, setCallerName] = useState('Priya Sharma');
  const [callerPhone, setCallerPhone] = useState('+919876543210');
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [voiceOutputOn, setVoiceOutputOn] = useState(true);
  const [isListening, setIsListening] = useState(false);

  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const lastSpokenEntryIdRef = useRef<string | null>(null);
  const recognitionRef = useRef<any>(null);

  const activeVertical =
    snapshot.verticals.find((v) => v.id === snapshot.activeVerticalId) ?? snapshot.verticals[0];

  const activeCall: CallSession | undefined =
    snapshot.calls.find((c) => c.callSid === selectedCallSid) ||
    snapshot.calls.find((c) => c.status === 'active') ||
    snapshot.calls[0];

  const verticalSpecialists = snapshot.specialists.filter(
    (s) => s.verticalId === snapshot.activeVerticalId,
  );

  const unackedAlerts = snapshot.alerts.filter((a) => !a.acknowledged);
  const latestTicket = snapshot.tickets[0];
  const radarCoords: Array<{ x: number; y: number }> = [
    { x: 74, y: 48 },
    { x: 256, y: 54 },
    { x: 168, y: 122 },
  ];
  const incidentCoord = { x: 175, y: 66 };

  // Auto-scroll transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeCall?.transcript.length]);

  // Speak new AI agent responses aloud when Voice Output is ON
  useEffect(() => {
    if (!voiceOutputOn || !activeCall || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    const lastAgentMsg = [...activeCall.transcript].reverse().find((t) => t.role === 'agent');
    if (lastAgentMsg && lastAgentMsg.id !== lastSpokenEntryIdRef.current && activeCall.status === 'active') {
      lastSpokenEntryIdRef.current = lastAgentMsg.id;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(lastAgentMsg.text);
      utterance.rate = 1.05;
      window.speechSynthesis.speak(utterance);
    }
  }, [activeCall?.transcript, activeCall?.status, voiceOutputOn]);

  const switchVertical = async (verticalId: VerticalId) => {
    await fetch(`${apiBase}/api/vertical`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verticalId }),
    });
  };

  const startCall = async (overrideName?: string, overridePhone?: string): Promise<string | null> => {
    const resp = await fetch(`${apiBase}/api/simulator/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        callerName: overrideName ?? callerName,
        callerPhone: overridePhone ?? callerPhone,
        verticalId: snapshot.activeVerticalId,
      }),
    });
    const data = (await resp.json()) as { call?: CallSession };
    if (data.call) {
      setSelectedCallSid(data.call.callSid);
      return data.call.callSid;
    }
    return null;
  };

  const sendUtterance = async (text: string, targetSid?: string) => {
    const clean = text.trim();
    if (!clean || isSending) return;
    setIsSending(true);
    try {
      let sid = targetSid || (activeCall?.status === 'active' ? activeCall.callSid : null);
      if (!sid) {
        sid = await startCall();
      }
      if (!sid) return;
      setInputText('');
      await fetch(`${apiBase}/api/simulator/turn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callSid: sid, utterance: clean }),
      });
    } finally {
      setIsSending(false);
    }
  };

  const runScenario = async (scenario: (typeof activeVertical.samplePrompts)[number]) => {
    setCallerName(scenario.callerName);
    setCallerPhone(scenario.callerPhone);
    const sid = await startCall(scenario.callerName, scenario.callerPhone);
    if (sid) {
      await sendUtterance(scenario.utterance, sid);
    }
  };

  const triggerInterrupt = async () => {
    if (!activeCall || activeCall.status !== 'active') return;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    await fetch(`${apiBase}/api/simulator/interrupt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        callSid: activeCall.callSid,
        heardUpTo: 'Caller cut in mid-sentence via barge-in',
      }),
    });
  };

  const triggerDtmf = async (digit: string) => {
    if (!activeCall || activeCall.status !== 'active') return;
    await fetch(`${apiBase}/api/simulator/dtmf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callSid: activeCall.callSid, digit }),
    });
  };

  const endActiveCall = async () => {
    if (!activeCall || activeCall.status !== 'active') return;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    await fetch(`${apiBase}/api/simulator/end`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ callSid: activeCall.callSid }),
    });
  };

  const toggleMic = async () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      alert('Browser Speech Recognition works best in Chrome or Edge. You can type or click any 1-click scenario below!');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    if (!activeCall || activeCall.status !== 'active') {
      await startCall();
    } else if ('speechSynthesis' in window && window.speechSynthesis.speaking) {
      await triggerInterrupt();
    }

    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.onstart = () => setIsListening(true);
    rec.onend = () => setIsListening(false);
    rec.onerror = () => setIsListening(false);
    rec.onresult = (event: any) => {
      const spoken = event.results?.[0]?.[0]?.transcript;
      if (spoken) {
        void sendUtterance(spoken);
      }
    };
    recognitionRef.current = rec;
    rec.start();
  };

  const ackAlert = async (id: string) => {
    await fetch(`${apiBase}/api/alerts/${id}/ack`, { method: 'POST' });
  };

  const advanceTicket = async (ticket: DispatchTicket) => {
    const next: Record<DispatchTicket['status'], DispatchTicket['status']> = {
      escalated: 'en_route',
      dispatched: 'en_route',
      en_route: 'resolved',
      resolved: 'resolved',
    };
    await fetch(`${apiBase}/api/tickets/${ticket.id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next[ticket.status] }),
    });
  };

  const resetDemo = async () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    await fetch(`${apiBase}/api/reset`, { method: 'POST' });
    setSelectedCallSid(null);
  };

  const waveClass =
    activeCall?.status === 'active'
      ? isListening
        ? 'active-caller'
        : isSending || activeCall.speakingState === 'thinking'
          ? 'active-thinking'
          : 'active-agent'
      : '';

  return (
    <>
      {unackedAlerts.map((alert) => (
        <div key={alert.id} className="emergency-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <ShieldAlert size={26} color="#fca5a5" />
            <div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: '#fca5a5', fontWeight: 700 }}>
                RED ALERT · {alert.severity.toUpperCase()} ESCALATION · {alert.callerName} ({alert.callerPhone})
              </div>
              <div style={{ fontSize: '0.92rem', fontWeight: 600, marginTop: 2 }}>
                {alert.location} — {alert.issueSummary}
              </div>
            </div>
          </div>
          <button className="btn btn-danger" onClick={() => ackAlert(alert.id)}>
            <CheckCircle2 size={15} />
            Acknowledge &amp; Assign Supervisor
          </button>
        </div>
      ))}

      <div className="mc-shell">
        {/* Top Vertical Switcher & Live KPI Telemetry */}
        <div className="control-strip">
          <div className="vertical-switcher">
            {snapshot.verticals.map((v) => (
              <button
                key={v.id}
                className={`vertical-btn ${v.id === snapshot.activeVerticalId ? 'active' : ''}`}
                onClick={() => switchVertical(v.id)}
              >
                <span>{v.badge}</span>
                <strong>{v.name}</strong>
              </button>
            ))}
          </div>

          <div className="kpi-row">
            <div className="kpi-chip">
              <span>Active Calls</span>
              <strong style={{ color: snapshot.metrics.activeCalls > 0 ? '#10b981' : undefined }}>
                {snapshot.metrics.activeCalls}
              </strong>
            </div>
            <div className="kpi-chip">
              <span>Dispatched</span>
              <strong>{snapshot.metrics.ticketsBooked}</strong>
            </div>
            <div className="kpi-chip">
              <span>Red Alerts</span>
              <strong style={{ color: snapshot.metrics.emergenciesHandled > 0 ? '#ef4444' : undefined }}>
                {snapshot.metrics.emergenciesHandled}
              </strong>
            </div>
            <div className="kpi-chip">
              <span>Avg AI Turn</span>
              <strong>{snapshot.metrics.avgLatencyMs ? `${snapshot.metrics.avgLatencyMs}ms` : '—'}</strong>
            </div>
            <div className="kpi-chip">
              <span>Barge-Ins</span>
              <strong style={{ color: '#f59e0b' }}>{snapshot.metrics.totalInterruptsHandled}</strong>
            </div>
            <button className="btn btn-sm" title="Reset Demo Board" onClick={resetDemo}>
              <RotateCcw size={14} />
              Reset
            </button>
          </div>
        </div>

        {/* 3-Column Command Center */}
        <div className="mc-grid">
          {/* LEFT COLUMN: Live Voice Phone Simulator & 1-Click Judge Scenarios */}
          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">
                <Radio size={16} color="#10b981" />
                Live Voice Line &amp; Simulator
              </div>
              <button
                className="btn btn-sm"
                onClick={() => setVoiceOutputOn((prev) => !prev)}
                title="Toggle Spoken Browser Audio"
              >
                {voiceOutputOn ? <Volume2 size={14} color="#10b981" /> : <VolumeX size={14} />}
                {voiceOutputOn ? 'Audio On' : 'Muted'}
              </button>
            </div>
            <div className="panel-body">
              <div className="waveform-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="pill pill-emerald">
                    <span className="live-dot" />
                    {activeCall?.status === 'active'
                      ? `${activeCall.source === 'twilio_phone' ? 'TWILIO CALL' : 'SIM CALL'} · ${activeCall.callSid}`
                      : 'LINE READY'}
                  </span>
                  <span style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: 'var(--text-2)' }}>
                    Agent: {activeVertical.agentName}
                  </span>
                </div>

                <div className={`waveform-bars ${waveClass}`}>
                  {WAVE_HEIGHTS.map((h, idx) => (
                    <div
                      key={idx}
                      className="wave-bar"
                      style={{
                        height: waveClass ? `${h}px` : '8px',
                        animationDelay: `${idx * 65}ms`,
                      }}
                    />
                  ))}
                </div>

                <div className="field-grid">
                  <input
                    className="input-field"
                    value={callerName}
                    onChange={(e) => setCallerName(e.target.value)}
                    placeholder="Caller Name"
                  />
                  <input
                    className="input-field"
                    value={callerPhone}
                    onChange={(e) => setCallerPhone(e.target.value)}
                    placeholder="+91 Phone"
                  />
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  {activeCall?.status !== 'active' ? (
                    <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => startCall()}>
                      <PhoneCall size={15} />
                      Start Live Call
                    </button>
                  ) : (
                    <>
                      <button
                        className={`btn ${isListening ? 'btn-danger' : 'btn-primary'}`}
                        style={{ flex: 1 }}
                        onClick={toggleMic}
                      >
                        {isListening ? <MicOff size={15} /> : <Mic size={15} />}
                        {isListening ? 'Stop Mic' : 'Speak (Mic)'}
                      </button>
                      <button className="btn btn-danger" onClick={endActiveCall}>
                        <PhoneOff size={15} />
                        End
                      </button>
                    </>
                  )}
                </div>

                {activeCall?.status === 'active' && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-amber btn-sm" style={{ flex: 1 }} onClick={triggerInterrupt}>
                      <Zap size={13} />
                      Interrupt Mid-Sentence
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => triggerDtmf('1')}
                    >
                      <AlertTriangle size={13} />
                      Keypad [1] SOS
                    </button>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: '0.73rem', fontFamily: 'var(--font-mono)', color: 'var(--text-2)', letterSpacing: '0.05em' }}>
                  1-CLICK JUDGE DEMO SCENARIOS ({activeVertical.badge})
                </div>
                {activeVertical.samplePrompts.map((sc) => (
                  <button
                    key={sc.label}
                    className="scenario-card"
                    disabled={isSending}
                    onClick={() => runScenario(sc)}
                  >
                    <div className="scenario-top">
                      <span>{sc.label}</span>
                      <span className={`pill ${sc.tag === 'EMERGENCY' || sc.tag === 'RED ALERT' || sc.tag === 'CRITICAL' ? 'pill-red' : 'pill-cyan'}`}>
                        {sc.tag}
                      </span>
                    </div>
                    <div className="scenario-quote">“{sc.utterance}”</div>
                  </button>
                ))}
              </div>

              {snapshot.calls.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: '0.73rem', fontFamily: 'var(--font-mono)', color: 'var(--text-2)' }}>
                    RECENT CALL SESSIONS ({snapshot.calls.length})
                  </div>
                  {snapshot.calls.slice(0, 4).map((call) => (
                    <button
                      key={call.callSid}
                      className="scenario-card"
                      style={{
                        borderColor:
                          activeCall?.callSid === call.callSid ? 'rgba(16, 185, 129, 0.55)' : undefined,
                      }}
                      onClick={() => setSelectedCallSid(call.callSid)}
                    >
                      <div className="scenario-top">
                        <span>{call.callerName}</span>
                        <span className={`pill ${call.status === 'active' ? 'pill-emerald' : ''}`}>
                          {call.status.toUpperCase()}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.72rem', fontFamily: 'var(--font-mono)', color: 'var(--text-2)' }}>
                        {call.callSid} · {call.engineUsed.toUpperCase()} · {call.transcript.length} events
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* CENTER COLUMN: Live Transcript & Inline Mid-Call AI Tool Telemetry */}
          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">
                <Bot size={16} color="#38bdf8" />
                Real-Time Transcript &amp; Mid-Call AI Tool Telemetry
              </div>
              <span className="pill pill-cyan">
                <Cpu size={12} />
                {snapshot.capabilities.activeEngine === 'gemini'
                  ? snapshot.capabilities.geminiModel
                  : snapshot.capabilities.activeEngine.toUpperCase()}
              </span>
            </div>

            <div className="transcript-scroll">
              {!activeCall ? (
                <div style={{ margin: 'auto', textAlign: 'center', maxWidth: 380, color: 'var(--text-2)', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
                  <PhoneCall size={34} color="#10b981" />
                  <strong style={{ color: 'var(--text-0)', fontSize: '1rem' }}>
                    Ready for Live Calls &amp; Instant Tool Execution
                  </strong>
                  <p style={{ fontSize: '0.84rem', lineHeight: 1.55 }}>
                    Click any <strong>1-Click Judge Scenario</strong> on the left, hit{' '}
                    <strong>Start Live Call</strong> to talk with your mic, or dial your connected
                    Twilio number to watch AI tools fire live here.
                  </p>
                </div>
              ) : (
                activeCall.transcript.map((entry) => {
                  if (entry.role === 'tool' && entry.toolTrace) {
                    return (
                      <div key={entry.id} className="msg-row tool">
                        <div className="tool-card">
                          <div className="tool-card-head">
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <Wrench size={13} />
                              TOOL CALLED: {entry.toolTrace.toolName}()
                            </span>
                            <span className="pill pill-amber">{entry.toolTrace.durationMs}ms</span>
                          </div>
                          <pre>
                            args: {JSON.stringify(entry.toolTrace.args)}
                            {'\n'}
                            result: {JSON.stringify(entry.toolTrace.result)}
                          </pre>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={entry.id} className={`msg-row ${entry.role}`}>
                      <div className="msg-meta">
                        <span>
                          {entry.role === 'caller'
                            ? activeCall.callerName.toUpperCase()
                            : entry.role === 'agent'
                              ? `${activeVertical.agentName.toUpperCase()} (AI)`
                              : 'SYSTEM'}
                        </span>
                        {entry.latencyMs && <span>· {entry.latencyMs}ms</span>}
                        {entry.interrupted && (
                          <span style={{ color: '#fcd34d', fontWeight: 700 }}>· INTERRUPTED</span>
                        )}
                      </div>
                      <div className="msg-bubble">{entry.text}</div>
                    </div>
                  );
                })
              )}
              <div ref={transcriptEndRef} />
            </div>

            <form
              className="composer-bar"
              onSubmit={(e) => {
                e.preventDefault();
                void sendUtterance(inputText);
              }}
            >
              <input
                className="input-field"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Type what the caller says (English or Hinglish) and press Enter..."
                disabled={isSending}
              />
              <button className="btn btn-primary" type="submit" disabled={isSending || !inputText.trim()}>
                <Send size={14} />
                {isSending ? 'Thinking...' : 'Send'}
              </button>
            </form>
          </div>

          {/* RIGHT COLUMN: Live Tactical Radar, Dispatch Queue, Crew Roster & SMS Log */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">
                  <Radio size={16} color="#10b981" />
                  Live Sector Dispatch Radar
                </div>
                <span className={`pill ${unackedAlerts.length > 0 ? 'pill-red' : 'pill-emerald'}`}>
                  {unackedAlerts.length > 0 ? 'INCIDENT LOCKED' : 'SECTORS CLEAR'}
                </span>
              </div>
              <div className="panel-body" style={{ padding: 12 }}>
                <div className="radar-wrap">
                  <svg viewBox="0 0 340 160" width="100%" height="148" style={{ display: 'block' }}>
                    <defs>
                      <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
                        <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(148,163,184,0.08)" strokeWidth="1" />
                      </pattern>
                    </defs>
                    <rect width="340" height="160" fill="url(#grid)" />
                    <circle cx="170" cy="80" r="34" fill="none" stroke="rgba(16,185,129,0.22)" strokeDasharray="3 4" />
                    <circle cx="170" cy="80" r="66" fill="none" stroke="rgba(16,185,129,0.16)" strokeDasharray="3 4" />
                    <circle cx="170" cy="80" r="98" fill="none" stroke="rgba(16,185,129,0.1)" />

                    {verticalSpecialists.map((sp, idx) => {
                      const pt = radarCoords[idx % radarCoords.length];
                      const isAssigned = latestTicket?.specialistName === sp.name;
                      const pinColor =
                        sp.status === 'priority_dispatch'
                          ? '#ef4444'
                          : sp.status === 'on_job'
                            ? '#f59e0b'
                            : '#10b981';
                      return (
                        <g key={sp.id}>
                          {isAssigned && (
                            <line
                              x1={pt.x}
                              y1={pt.y}
                              x2={incidentCoord.x}
                              y2={incidentCoord.y}
                              stroke={latestTicket.urgency === 'emergency' ? '#ef4444' : '#38bdf8'}
                              strokeWidth="2"
                              strokeDasharray="5 4"
                            />
                          )}
                          <circle cx={pt.x} cy={pt.y} r="6" fill={pinColor} />
                          <text
                            x={pt.x}
                            y={pt.y + 17}
                            textAnchor="middle"
                            fill="#cbd5e1"
                            fontSize="9.5"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {sp.name.split(' ')[0]}
                          </text>
                        </g>
                      );
                    })}

                    {(latestTicket || unackedAlerts.length > 0) && (
                      <g>
                        <circle
                          className="radar-pulse"
                          cx={incidentCoord.x}
                          cy={incidentCoord.y}
                          r="9"
                          fill="none"
                          stroke={unackedAlerts.length > 0 ? '#ef4444' : '#38bdf8'}
                          strokeWidth="2"
                        />
                        <circle
                          cx={incidentCoord.x}
                          cy={incidentCoord.y}
                          r="5"
                          fill={unackedAlerts.length > 0 ? '#ef4444' : '#38bdf8'}
                        />
                        <text
                          x={incidentCoord.x}
                          y={incidentCoord.y - 12}
                          textAnchor="middle"
                          fill={unackedAlerts.length > 0 ? '#fca5a5' : '#7dd3fc'}
                          fontSize="9.5"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {latestTicket ? latestTicket.confirmationCode : 'RED ALERT'}
                        </text>
                      </g>
                    )}
                  </svg>
                </div>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">
                  <Zap size={16} color="#f59e0b" />
                  Live Dispatch Queue ({snapshot.tickets.length})
                </div>
              </div>
              <div className="panel-body" style={{ maxHeight: 280, overflowY: 'auto' }}>
                {snapshot.tickets.length === 0 ? (
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-2)' }}>
                    No tickets booked yet. Run a scenario or speak on a call to watch the AI create a
                    live ticket automatically.
                  </p>
                ) : (
                  snapshot.tickets.map((t) => (
                    <div
                      key={t.id}
                      className={`ticket-card ${t.urgency === 'emergency' ? 'emergency' : ''}`}
                    >
                      <div className="ticket-head">
                        <span className="code-badge">{t.confirmationCode}</span>
                        <span
                          className={`pill ${
                            t.status === 'escalated'
                              ? 'pill-red'
                              : t.status === 'resolved'
                                ? 'pill-emerald'
                                : 'pill-amber'
                          }`}
                        >
                          {t.status.replace('_', ' ').toUpperCase()}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                        {t.serviceType} · {t.callerName}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-2)' }}>
                        Crew: <strong style={{ color: 'var(--text-0)' }}>{t.specialistName}</strong> · {t.slotLabel}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-2)' }}>📍 {t.address}</div>
                      {t.status !== 'resolved' && (
                        <button
                          className="btn btn-sm"
                          style={{ alignSelf: 'flex-start', marginTop: 2 }}
                          onClick={() => advanceTicket(t)}
                        >
                          Mark {t.status === 'en_route' ? 'Resolved' : 'En Route'}
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">
                  <Users size={16} color="#10b981" />
                  On-Duty Roster ({activeVertical.badge})
                </div>
              </div>
              <div className="panel-body">
                {verticalSpecialists.map((sp) => (
                  <div key={sp.id} className="specialist-row">
                    <div>
                      <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{sp.name}</div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-2)' }}>
                        {sp.role} · ETA {sp.etaMinutes}m
                      </div>
                    </div>
                    <span
                      className={`pill ${
                        sp.status === 'available'
                          ? 'pill-emerald'
                          : sp.status === 'priority_dispatch'
                            ? 'pill-red'
                            : 'pill-amber'
                      }`}
                    >
                      {sp.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">
                  <MessageSquare size={16} color="#38bdf8" />
                  Twilio SMS Confirmations ({snapshot.smsLog.length})
                </div>
              </div>
              <div className="panel-body" style={{ maxHeight: 190, overflowY: 'auto' }}>
                {snapshot.smsLog.length === 0 ? (
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>
                    SMS confirmations fired mid-call will appear here with live Twilio SIDs.
                  </p>
                ) : (
                  snapshot.smsLog.map((sms) => (
                    <div key={sms.id} className="sms-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: '#7dd3fc' }}>
                        <span>TO: {sms.to}</span>
                        <span>{sms.mode === 'twilio_live' ? 'TWILIO LIVE' : 'PREVIEW SMS'}</span>
                      </div>
                      <div style={{ color: 'var(--text-1)', lineHeight: 1.4 }}>{sms.message}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
