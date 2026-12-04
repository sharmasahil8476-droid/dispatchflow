import React, { useEffect, useState } from 'react';
import { Activity, Layers, PhoneCall, Radio } from 'lucide-react';
import { LandingView } from './components/LandingView';
import { MissionControl } from './components/MissionControl';
import { HackathonGuideModal } from './components/HackathonGuideModal';
import type { DashboardSnapshot } from './types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export default function App() {
  const [view, setView] = useState<'mission' | 'landing'>('mission');
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [connectModalOpen, setConnectModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    let ws: WebSocket | null = null;
    let retryTimer: number | undefined;

    const loadInitial = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/state`);
        if (res.ok && active) {
          setSnapshot((await res.json()) as DashboardSnapshot);
        }
      } catch {
        // Retry via WS reconnect
      }
    };

    const connectWs = () => {
      const wsBase = API_BASE
        ? API_BASE.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:')
        : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`;

      ws = new WebSocket(`${wsBase}/ws/dashboard`);
      ws.onopen = () => {
        if (active) setWsConnected(true);
      };
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as { type: string; payload: DashboardSnapshot };
          if (msg.type === 'snapshot' && active) {
            setSnapshot(msg.payload);
          }
        } catch {
          // Ignore invalid packets
        }
      };
      ws.onclose = () => {
        if (!active) return;
        setWsConnected(false);
        retryTimer = window.setTimeout(connectWs, 2000);
      };
    };

    void loadInitial();
    connectWs();

    return () => {
      active = false;
      if (retryTimer) window.clearTimeout(retryTimer);
      ws?.close();
    };
  }, []);

  return (
    <div>
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <Radio size={18} />
          </div>
          <div>
            <div className="brand-title">DispatchFlow</div>
            <div className="brand-sub">VOICE AI DISPATCH · MISSION CONTROL</div>
          </div>
        </div>

        <nav className="nav-tabs">
          <button
            className={`nav-tab ${view === 'mission' ? 'active' : ''}`}
            onClick={() => setView('mission')}
          >
            <Activity size={15} />
            Mission Control
          </button>
          <button
            className={`nav-tab ${view === 'landing' ? 'active' : ''}`}
            onClick={() => setView('landing')}
          >
            <Layers size={15} />
            Product &amp; Pricing
          </button>
        </nav>

        <div className="topbar-right">
          <span className={`pill ${wsConnected ? 'pill-emerald' : 'pill-amber'}`}>
            <span className="live-dot" style={{ background: wsConnected ? '#10b981' : '#f59e0b' }} />
            {wsConnected ? 'LIVE SYNC' : 'CONNECTING'}
          </span>
          <button className="btn btn-sm" onClick={() => setConnectModalOpen(true)}>
            <PhoneCall size={14} />
            Connect Twilio
          </button>
        </div>
      </header>

      {view === 'landing' ? (
        <LandingView
          capabilities={snapshot?.capabilities}
          onLaunchMissionControl={() => setView('mission')}
          onOpenConnectModal={() => setConnectModalOpen(true)}
        />
      ) : snapshot ? (
        <MissionControl snapshot={snapshot} apiBase={API_BASE} />
      ) : (
        <div style={{ padding: 64, textAlign: 'center', color: 'var(--text-2)' }}>
          Connecting to DispatchFlow realtime server...
        </div>
      )}

      <HackathonGuideModal
        open={connectModalOpen}
        capabilities={snapshot?.capabilities}
        onClose={() => setConnectModalOpen(false)}
      />
    </div>
  );
}
