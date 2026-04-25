# MindGuardian AI

Voice-first mental health companion. React + TypeScript + Vite + Tailwind, powered by Groq Llama 70B, FHIR R4 for all health data, fully offline-capable, multilingual (EN / ES / FR / HI / AR).

## Quick start

```bash
npm install
cp .env.example .env   # then add your GROQ_API_KEY
npm run dev            # http://localhost:5173
npm run build
```

`GROQ_API_KEY` is read only by the Vite dev/preview server proxy at `/api/chat`; it is not exposed as a `VITE_` browser variable. For production hosting, add the same `/api/chat` proxy as a serverless function or backend route.

> Without an API key the app still runs end-to-end in **demo mode** with deterministic fallbacks. Click **Profile → Load Demo Data** to seed 7 days of realistic FHIR observations and see the full Monitor / Insights / Mirror experience.

## Highlights

- **Voice agent** — Web Speech API for STT/TTS, Web Audio API for biomarker capture (energy, pitch variability, speech rate, pauses). Live waveform via Canvas. No raw audio is ever stored.
- **Groq Llama 3.3 70B Versatile** — OpenAI-compatible chat completions, JSON-only structured responses, system prompt with cognitive distortion detection (5 patterns).
- **FHIR R4 store** — Patient, Observation (LOINC-coded mood/sleep/stress + custom MG codes for voice biomarkers and distortions), Communication, Condition, CarePlan. Stored under `localStorage["mindguardian_fhir_store"]`.
- **Behavioral drift engine** — baseline builder, weighted drift score, linear-regression burnout trajectory, lag-correlation trigger detection.
- **3-tier escalation** — gentle nudges → trusted-person prompt → full crisis resources (localised per language).
- **Mobile-first PWA layout** — bottom nav on mobile, sidebar on desktop. Dark mode. RTL support for Arabic.

## Architecture

```
src/
  components/   layout, voice, chat, monitor, interventions, mirror, escalation, shared
  pages/        Onboarding, Home, VoiceChat, TextChat, Monitor, Insights, Mirror, Profile
  services/     ai.ts · fhir.ts · voice.ts · analysis.ts · patterns.ts
  store/        Zustand store w/ persistence
  hooks/        useVoiceAgent
  types/        FHIR R4 types · MentalStateVector / DriftScore / Trajectory
  i18n/         en · es · fr · hi · ar
  demo/         seedData.ts
```

## Privacy

All data lives in browser `localStorage`. Voice biomarkers are derived numerically and stored as FHIR Observations — the audio stream is discarded as soon as a session ends. Use **Profile → Export FHIR bundle** to take it with you, or **Delete all my data** to wipe.
