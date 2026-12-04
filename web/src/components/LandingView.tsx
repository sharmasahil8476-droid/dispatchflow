import React from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cpu,
  PhoneCall,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { SystemCapabilities } from '../types';

interface LandingViewProps {
  capabilities?: SystemCapabilities;
  onLaunchMissionControl: () => void;
  onOpenConnectModal: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  capabilities,
  onLaunchMissionControl,
  onOpenConnectModal,
}) => {
  return (
    <div className="landing-wrap">
      <section className="hero">
        <div className="pill pill-emerald">
          <span className="live-dot" />
          TWILIO CONVERSATIONRELAY + GEMINI 4 INTERACTIONS API
        </div>
        <h1>
          Never Miss an Urgent Call. <span>Voice AI Dispatch</span> That Acts Mid-Call.
        </h1>
        <p>
          DispatchFlow answers live phone calls in natural English and Hinglish, handles mid-sentence
          interruptions, checks real technician availability, books slots, fires SMS confirmations,
          and triggers supervisor Red Alerts in under a second.
        </p>
        <div className="hero-actions">
          <button className="btn btn-primary" onClick={onLaunchMissionControl}>
            <Activity size={16} />
            Open Live Mission Control
            <ArrowRight size={15} />
          </button>
          <button className="btn" onClick={onOpenConnectModal}>
            <PhoneCall size={16} />
            Connect Your Twilio Number
          </button>
        </div>
        <div className="pill" style={{ marginTop: 4 }}>
          Engine Status:{' '}
          <strong style={{ color: '#6ee7b7' }}>
            {capabilities?.activeEngine?.toUpperCase() || 'READY'}
          </strong>
          {' · '}
          Line: {capabilities?.twilioPhoneNumber || 'Interactive Web Phone Ready'}
        </div>
      </section>

      <section className="feature-grid">
        <div className="feature-card">
          <Zap size={22} color="#10b981" />
          <h3>Sub-Second Barge-In &amp; Turn-Taking</h3>
          <p>
            Powered by Twilio ConversationRelay WebSockets. Callers can interrupt naturally mid-sentence
            or press keypad [1] to escalate immediately—stale audio drops instantly.
          </p>
        </div>
        <div className="feature-card">
          <Cpu size={22} color="#38bdf8" />
          <h3>5 Real Mid-Call AI Tools</h3>
          <p>
            Gemini 4 Hydrogen executes caller history lookups, live slot checks, technician dispatch,
            emergency supervisor escalations, and live Twilio SMS before the caller hangs up.
          </p>
        </div>
        <div className="feature-card">
          <ShieldAlert size={22} color="#ef4444" />
          <h3>Live Red-Alert Mission Control</h3>
          <p>
            Every call streams live transcripts, tool latency telemetry, and booking cards to your
            operations team over WebSockets—with 1-click emergency takeover.
          </p>
        </div>
        <div className="feature-card">
          <Sparkles size={22} color="#f59e0b" />
          <h3>Multi-Vertical Ready in 1 Click</h3>
          <p>
            Pre-configured dispatch brains for Field Service &amp; HVAC, Urgent Care Clinics, and
            24/7 Campus Hostel Operations—adaptable to any service business in minutes.
          </p>
        </div>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.85rem' }}>
            Transparent B2B SaaS Pricing
          </h2>
          <p style={{ color: 'var(--text-2)', marginTop: 6, fontSize: '0.94rem' }}>
            Built for service businesses, clinics, property ops, and local fleets that lose revenue to missed calls.
          </p>
        </div>

        <div className="pricing-grid">
          <div className="price-card">
            <span className="pill">STARTER</span>
            <div className="price-num">
              $49 <span>/ month</span>
            </div>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-2)' }}>
              For single-location shops, clinics, and campus helpdesks.
            </p>
            <ul className="price-list">
              <li><CheckCircle2 size={14} color="#10b981" style={{ display: 'inline', marginRight: 6 }} />500 live AI voice minutes/mo</li>
              <li><CheckCircle2 size={14} color="#10b981" style={{ display: 'inline', marginRight: 6 }} />1 dedicated Twilio hotline number</li>
              <li><CheckCircle2 size={14} color="#10b981" style={{ display: 'inline', marginRight: 6 }} />Automated booking + SMS confirmations</li>
              <li><CheckCircle2 size={14} color="#10b981" style={{ display: 'inline', marginRight: 6 }} />Live Mission Control dashboard</li>
            </ul>
            <button className="btn" onClick={onLaunchMissionControl}>
              Try Live Demo
            </button>
          </div>

          <div className="price-card featured">
            <span className="pill pill-emerald">GROWTH · MOST POPULAR</span>
            <div className="price-num">
              $199 <span>/ month</span>
            </div>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-2)' }}>
              For multi-crew dispatchers, urgent care groups &amp; 24/7 ops teams.
            </p>
            <ul className="price-list">
              <li><CheckCircle2 size={14} color="#10b981" style={{ display: 'inline', marginRight: 6 }} />3,000 live AI voice minutes/mo</li>
              <li><CheckCircle2 size={14} color="#10b981" style={{ display: 'inline', marginRight: 6 }} />Up to 5 local numbers + custom voices</li>
              <li><CheckCircle2 size={14} color="#10b981" style={{ display: 'inline', marginRight: 6 }} />Emergency supervisor Red-Alert routing</li>
              <li><CheckCircle2 size={14} color="#10b981" style={{ display: 'inline', marginRight: 6 }} />CRM webhooks, PostHog telemetry &amp; SLA alerts</li>
            </ul>
            <button className="btn btn-primary" onClick={onLaunchMissionControl}>
              Launch Mission Control
            </button>
          </div>

          <div className="price-card">
            <span className="pill pill-cyan">ENTERPRISE</span>
            <div className="price-num">
              Custom <span>/ volume</span>
            </div>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-2)' }}>
              For regional franchises, logistics fleets &amp; hospital networks.
            </p>
            <ul className="price-list">
              <li><CheckCircle2 size={14} color="#10b981" style={{ display: 'inline', marginRight: 6 }} />Unlimited concurrent SIP / Relay trunks</li>
              <li><CheckCircle2 size={14} color="#10b981" style={{ display: 'inline', marginRight: 6 }} />Custom multilingual voice cloning</li>
              <li><CheckCircle2 size={14} color="#10b981" style={{ display: 'inline', marginRight: 6 }} />Zero-data-retention private cloud deploy</li>
              <li><CheckCircle2 size={14} color="#10b981" style={{ display: 'inline', marginRight: 6 }} />Dedicated dispatch integrations</li>
            </ul>
            <button className="btn" onClick={onOpenConnectModal}>
              View Architecture
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
