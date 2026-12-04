# DispatchFlow — Real-Time Voice AI Dispatcher & Mission Control

> Built for **HackTheFuture (Unstop)** & **Twilio Voice AI Hackathon ($30,000 on Devpost)** — and structured as a real B2B SaaS ready for **PostHog, Microsoft Founders Hub, AWS Activate, and ElevenLabs Startup Grants**.

## What It Does
DispatchFlow turns missed business calls into instant, dispatched tickets:
- **Real Phone Calls via Twilio ConversationRelay:** Sub-second natural speech, mid-sentence **barge-in interruption** handling, and **DTMF keypad [1] emergency escalation** (`/twiml` + `/ws/twilio`).
- **Real-Time Mid-Call AI Tool Calling (Gemini 4 Hydrogen + Groq Backup):**
  1. `lookup_caller_history` — Recognizes VIP & returning callers automatically.
  2. `check_available_slots` — Checks live technician / doctor / campus crew windows.
  3. `create_dispatch_ticket` — Reserves the slot, assigns a specialist, and pushes a live ticket (`DF-XXXX`) onto Mission Control.
  4. `escalate_emergency` — Fires an instant **RED ALERT** banner for human supervisors on safety, burst-pipe, medical, or stuck-elevator emergencies.
  5. `send_sms_confirmation` — Sends an instant Twilio SMS confirmation (or logs a preview SMS in simulator mode).
- **Live Browser Voice Simulator:** Test everything immediately with your laptop mic or 1-click judge scenarios—even before connecting a Twilio phone number!
- **Multi-Vertical Ready:** Switch between **SwiftFix Field Dispatch**, **MedPulse Urgent Care**, and **CampusHub Hostel & IT Ops** in 1 click.

---

## 2-Minute Quickstart (100% Free T1 Stack)

```bash
# 1. Install dependencies
npm run install:all

# 2. Copy env template and paste your FREE Google AI Studio key (optional — works in Demo mode even without keys!)
cp .env.example .env

# 3. Start backend (port 8787) and frontend (port 5173)
npm run dev:server
npm run dev:web
```

Open `http://localhost:5173` — click any **1-Click Judge Scenario** or press **Start Live Call** to speak with your mic!

---

## Connecting a Real Twilio Phone Number (For Twilio Devpost Submission)
1. Claim a free Twilio trial (or apply your hackathon promo code inside Twilio Console → Upgrade Project → **Use Promo**).
2. Run a tunnel (`ngrok http 8787`) or deploy `server/` to **Oracle Cloud Always Free / Render / Azure for Students**.
3. Set `PUBLIC_BASE_URL`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, and `GEMINI_API_KEY` in `.env`.
4. In **Twilio Console → Active Numbers → Your Number → Voice Configuration → A call comes in**, select **Webhook (HTTP POST)** and paste:
   ```
   https://your-public-url/twiml
   ```
5. Call your Twilio number and watch **Mission Control** light up in real time!

---

## Deploying to $0 Production (T2 Grant Ready!)
- **Frontend (`web/dist`):** Deploy to **Cloudflare Pages** (unlimited bandwidth, commercial-safe). Set `VITE_API_BASE_URL` to your backend URL.
- **Backend (`server/`):** Deploy to **Oracle Cloud Always Free ARM** or **Render** or **Azure for Students**.
- **Custom Domain & Email:** Connect your free `.xyz` domain from **HackTheFuture** to **Cloudflare DNS + Email Routing** (`founder@yourdomain.xyz`) so your live product site qualifies cleanly for **PostHog ($50K), Microsoft Founders Hub, AWS Activate, and ElevenLabs Startup Grants**!

---

## License
MIT License — see [LICENSE](./LICENSE).
