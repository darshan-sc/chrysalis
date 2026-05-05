# Chrysalis

> notice the pattern. interrupt the loop. change the groove.

Chrysalis is a research-grounded journaling app for interrupting behavioral loops — procrastination, avoidance, compulsive checking, people-pleasing, perfectionism paralysis, whatever keeps showing up.

You log a moment. The app extracts what happened (trigger, thought, emotion, behavior, reward). When the same pattern shows up three times, it crystallizes into a **loop** — a named, visible thing you can now choose against. The next time you log a matching moment, the app generates a short, compassionate intervention grounded in ACT defusion, self-distancing, and neuroplasticity research.

**Your thoughts never leave your device.** Everything is stored locally in IndexedDB. The AI provider sees the text of your entry (briefly, with no identifier) and returns a pattern. There is no account, no cloud database, no tracking.

## Research grounding

- **ACT defusion** (Hayes, 2012) — quick tap labels are written as observer-mode narration ("the thought said no") to create psychological distance
- **Self-distancing** (Kross, 2014) — Reframe interventions open in third person to reduce emotional reactivity
- **Amygdala labeling** (Lieberman, 2007) — emotion labels are surfaced for 1.5s before confirmation; naming reduces reactivity
- **Implementation intentions** (Gollwitzer, 1999) — Action Override interventions end with if-then plans
- **Expressive writing** (Pennebaker, 1997) — end-of-day reflect prompts are meaning-making, not descriptive

## Stack

- Next.js 16 + React 19 + TypeScript strict
- Dexie (IndexedDB) — local-first storage
- Google Gemini 2.5 Flash — pattern extraction, intervention generation, embeddings
- Groq Llama 3.3 70B — fallback when Gemini rate-limits
- Upstash Redis — per-IP rate limiting on the API proxy
- Tailwind CSS v4
- PWA (`@ducanh2912/next-pwa`) — installable, offline shell

## Self-hosting

```bash
# Clone
gh repo clone darshan-sc/chrysalis
cd chrysalis

# Install
npm install

# Configure
cp .env.local.example .env.local
# Add: GEMINI_API_KEY (required), GROQ_API_KEY (optional fallback)
# Add: UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN (required for prod)

# Run
npm run dev
# → http://localhost:3000
```

Free tier covers everything: Gemini gives 1500 req/day free, Upstash gives 10k commands/day free. For a single-user instance you will not pay a cent.

## Why a fork of this exists

This is a v3 fork by [@soumikbhatta](https://github.com/soumikbhatta) of [@darshan-sc](https://github.com/darshan-sc)'s original. Darshan built the v2 — the research-grounded interventions, defusion language, the entire flow. This fork replaces OpenAI with Gemini (so it can be free forever), hardens local-data backup UX, adds a landing page and onboarding, and reframes the positioning around privacy-first AI. The thesis hasn't changed. Only the bill and the landing page copy have.

## Not supported

- Cloud sync (intentionally)
- Accounts (intentionally)
- Your therapist seeing your loops (different product — see [issues](https://github.com/darshan-sc/chrysalis/issues) if you want this)
- Push notifications (yet)
- Multi-device (export your JSON, import on the other device — manual for now)

## License

MIT, unless Darshan says otherwise.
