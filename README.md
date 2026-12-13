# Viva-Boss

Turn one lab topic into a mock viva. **Viva-Boss** is an adaptive, voice-enabled AI mock viva examination platform built with Next.js, TypeScript, Tailwind CSS, and Framer Motion.

**Live App:** [https://viva-boss.vercel.app/](https://viva-boss.vercel.app/)

---

## AI Viva Engine (API-Key Powered)

Viva-Boss runs a dedicated server-side AI examiner (`lib/ai/examiner.ts`) powered by an AI API key (`GEMINI_API_KEY`, defaulting to `gemini-3.5-flash-lite` via its OpenAI-compatible endpoint):

- **Adaptive Question Generation:** Generates one focused oral question at a time, adapting difficulty (`easy` → `medium` → `hard`) based on previous answers, skips, and misconceptions.
- **Source-Grounded Probing:** When study materials (PDF, TXT, or code) are uploaded, questions and grading are pinned to retrieved source chunks.
- **Structured Rubric Grading:** Evaluates answers across `accuracy`, `understanding`, `completeness`, and `clarity` using strict JSON schema output.
- **Zero Client Key Exposure:** The AI API key is read exclusively on the server (`process.env.GEMINI_API_KEY` in `.env.local` or deployment env vars) and is never exposed to the browser.
- **Neural Voice Narration (ElevenLabs + Fallback):** Server-side `/api/speech/tts` uses `ELEVENLABS_API_KEY` (`eleven_flash_v2_5`, default voice `EXAVITQu4vr4xnSDxMaL` / Sarah) with in-memory repeat caching, same-origin enforcement, and per-IP rate limiting, falling back automatically to upgraded browser voices (`Google US English` / `Natural`).
- **Graceful Simulated Fallback:** When no API key is configured, Viva-Boss falls back to clearly labelled simulated responses so the UI and examination flow remain testable offline.

---

## Application Routes

| Route | Purpose |
| --- | --- |
| `/` | Landing page with interactive examiner preview |
| `/dashboard` | Performance overview, score trends, weak topics, and saved materials |
| `/setup` | Configure subject, topic, difficulty, examiner style, and Exam/Practice mode |
| `/materials` | Upload or paste study notes, lab manuals, PDFs, or code |
| `/viva` | Live voice & text examination room with AI narration and animated states |
| `/practice` | Practice mode entry |
| `/report` | Post-viva scorecard, rubric breakdown, and weak-spot takeaways |
| `/history` | Past viva sessions |
| `/settings` | Theme and viva preferences |

---

## Local Setup & Scripts

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure your server-side API keys in `.env.local` (copied from `.env.example`):
   ```env
   GEMINI_API_KEY=your-gemini-api-key
   GEMINI_MODEL=gemini-3.5-flash-lite
   ELEVENLABS_API_KEY=your-elevenlabs-api-key
   ELEVENLABS_VOICE_ID=EXAVITQu4vr4xnSDxMaL
   ELEVENLABS_MODEL_ID=eleven_flash_v2_5
   ```
3. Run the app and checks:
   ```bash
   npm run dev               # Start Next.js dev server (http://localhost:3000)
   npm run typecheck         # TypeScript check (tsc --noEmit)
   npm run lint              # ESLint
   npm run test:exam         # Vitest live-exam & voice test suite
   npm run test:integration  # Node integration tests
   npm run build             # Production build
   ```

---

## Deployment & Rollback

- **Vercel Environment Variables:** Set `GEMINI_API_KEY` and `ELEVENLABS_API_KEY` (optional: `GEMINI_MODEL`, `ELEVENLABS_VOICE_ID`, `ELEVENLABS_MODEL_ID`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) in Project Settings → Environment Variables.
- **Rollback:** Revert the offending commit on `main` and push to trigger an automatic Vercel redeploy:
  ```bash
  git revert <commit-sha> && git push origin main
  ```
