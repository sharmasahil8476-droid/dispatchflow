import React from 'react';
import { Check, Copy, PhoneCall, X } from 'lucide-react';
import type { SystemCapabilities } from '../types';

interface HackathonGuideModalProps {
  open: boolean;
  capabilities?: SystemCapabilities;
  onClose: () => void;
}

export const HackathonGuideModal: React.FC<HackathonGuideModalProps> = ({
  open,
  capabilities,
  onClose,
}) => {
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  if (!open) return null;

  const copyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const twimlUrl = capabilities?.twimlWebhookUrl || 'http://localhost:8787/twiml';
  const wsUrl = capabilities?.twilioWsUrl || 'ws://localhost:8787/ws/twilio';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="panel-header">
          <div className="panel-title">
            <PhoneCall size={17} color="#10b981" />
            Connect Live Twilio Phone Line (3-Minute Setup)
          </div>
          <button className="btn btn-sm" onClick={onClose}>
            <X size={14} />
          </button>
        </div>
        <div className="panel-body" style={{ gap: 14 }}>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-1)', lineHeight: 1.55 }}>
            DispatchFlow works right now via the built-in browser microphone &amp; call simulator. To
            accept <strong>real phone calls</strong> via Twilio ConversationRelay:
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <strong style={{ fontSize: '0.82rem' }}>1. Expose localhost or deploy server</strong>
            <div className="code-block">ngrok http 8787  # or deploy server/ to Render / Oracle Cloud</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <strong style={{ fontSize: '0.82rem' }}>2. Add keys to <code>.env</code> (Free Google AI Studio + Twilio)</strong>
            <div className="code-block">
              GEMINI_API_KEY=your_free_google_ai_studio_key{'\n'}
              PUBLIC_BASE_URL=https://your-ngrok-or-domain.com{'\n'}
              TWILIO_ACCOUNT_SID=ACxxxx{'\n'}
              TWILIO_AUTH_TOKEN=xxxx{'\n'}
              TWILIO_PHONE_NUMBER=+1xxxxxxxxxx
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '0.82rem' }}>3. Paste into Twilio Console → Phone Number → Voice Webhook (HTTP POST)</strong>
              <button className="btn btn-sm" onClick={() => copyText('twiml', twimlUrl)}>
                {copiedKey === 'twiml' ? <Check size={12} /> : <Copy size={12} />}
                Copy
              </button>
            </div>
            <div className="code-block">{twimlUrl}</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.76rem', color: 'var(--text-2)' }}>ConversationRelay WebSocket Endpoint</span>
              <button className="btn btn-sm" onClick={() => copyText('ws', wsUrl)}>
                {copiedKey === 'ws' ? <Check size={12} /> : <Copy size={12} />}
                Copy
              </button>
            </div>
            <div className="code-block">{wsUrl}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
