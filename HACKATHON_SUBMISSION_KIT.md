# DispatchFlow — Hackathon & T2 Founder Grant Submission Kit

Use this file directly for:
1. **HackTheFuture (Unstop)** Round 1 Idea PDF (due **Dec 25–26, 2026**)
2. **Twilio Voice AI Hackathon** Devpost Submission + Demo Video Script (due **Jan 25, 2027**)
3. **T2 Founder Grant Applications** (PostHog $50K, Microsoft Founders Hub, AWS Activate, ElevenLabs 33M chars)

---

## 1. HackTheFuture (Unstop) — Round 1 Structured Idea Outline
*Copy into Google Docs / Notion / Canva and export as a clean 4-page PDF:*

- **Project Name:** DispatchFlow — Real-Time Voice AI Dispatcher & Mission Control
- **Problem Statement:** Small clinics, home-repair/HVAC businesses, and university hostels miss 35–45% of inbound phone calls during peak hours or late at night. Legacy IVR menus ("Press 1, Press 2...") frustrate panicked callers, causing lost revenue and delayed emergency response.
- **Proposed Solution:** An end-to-end Voice AI Dispatch platform that picks up live calls over **Twilio ConversationRelay**, understands natural English & Hinglish, supports mid-sentence interruptions and DTMF keypad SOS (`[1]`), executes **5 real-time backend tools mid-call** via **Google Gemini 4 Hydrogen** (caller history lookup, live slot check, technician dispatch, Red-Alert supervisor escalation, instant SMS confirmation), and streams every transcript & ticket onto a real-time WebSocket **Mission Control** dashboard.
- **Tech Stack:** TypeScript, Node.js, Express, WebSockets (`ws`), Twilio ConversationRelay + SMS API, `@google/genai` Interactions API (`gemini-4-hydrogen`) with Groq backup, React + Vite frontend deployed on Cloudflare Pages.
- **Business Model & Impact:** B2B SaaS ($49 Starter / $199 Growth / Custom Enterprise) targeting field service fleets, clinics, and property operations—cutting missed calls to 0% and dispatch time from ~12 minutes to under 30 seconds.

---

## 2. Twilio Voice AI Hackathon — Under-3-Minute Demo Video Script
*Record in 1080p with free **OBS Studio** (split screen: Mission Control on screen + phone on speakerphone calling your Twilio number!):*

- **0:00–0:20 (Hook & Problem):** "Every day, clinics, repair shops, and campus helpdesks lose urgent calls to voicemail or clunky phone trees. Meet **DispatchFlow**—a real-time Voice AI Dispatcher built with Twilio ConversationRelay and Gemini 4 Hydrogen that actually takes action mid-call."
- **0:20–1:15 (Live Phone Call #1 — Hinglish Booking + Tool Calling):** Dial your live Twilio number on speakerphone. Speak naturally in Hinglish about a broken AC. Show Mission Control lighting up LIVE: `lookup_caller_history()` recognizes Priya (VIP), `check_available_slots()` finds live slots, `create_dispatch_ticket()` drops card `DF-XXXX` onto the right-hand Dispatch Queue, and `send_sms_confirmation()` fires a real Twilio SMS!
- **1:15–1:55 (Live Phone Call #2 — Mid-Sentence Barge-In + Burst Pipe Emergency + Keypad [1]):** Interrupt the AI mid-sentence ("WAIT—forget AC, a water pipe just burst at Flat 402!"). Show the `INTERRUPTED` badge appear instantly as Twilio halts stale audio, `escalate_emergency()` flashes the glowing **RED ALERT** banner on Mission Control, and click **Acknowledge & Assign Supervisor**.
- **1:55–2:30 (Architecture & Multi-Vertical SaaS):** Briefly show switching verticals (`MedPulse Urgent Care` / `CampusHub Hostel Ops`), the `Product & Pricing` SaaS view, and how `/twiml` + `/ws/twilio` + `X-Twilio-Signature` + Gemini Interactions API keep latency ultra-low.

---

## 3. T2 Founder Grant Application Pitch (Copy-Paste Template)
*Use once deployed to your free `.xyz` domain on Cloudflare Pages with `founder@yourdomain.xyz`:*

- **One-Line Pitch:** DispatchFlow is a B2B Voice AI reception and live field-dispatch platform that answers urgent business calls, executes real-time booking/escalation tools mid-call, and syncs live with an operations Mission Control dashboard.
- **Target Customers:** Local field-service businesses (HVAC, plumbing, electrical), urgent care clinics, and campus/property management teams.
- **Monetization:** Monthly SaaS subscriptions ($49/mo Starter for 500 voice minutes, $199/mo Growth for 3,000 minutes + multi-line emergency routing, Custom Enterprise).
- **How We Use Credits (Tailor 1 line per grant):**
  - *ElevenLabs Grants:* Ultra-low-latency expressive multilingual voices (English, Hindi, Hinglish) for natural mid-call customer conversations and voice cloning for brand-specific dispatchers.
  - *Microsoft Founders Hub / AWS Activate:* Hosting low-latency WebSocket Voice Relay backends, persistent databases, and LLM inference across regions.
  - *PostHog:* Tracking call-to-booking conversion funnels, tool-call latency telemetry, and live dashboard session replays for operations teams.
