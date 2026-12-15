# Viva-Boss

Turn one lab topic into a mock viva. **Viva-Boss** is an adaptive, voice-enabled AI mock viva examination platform built with Next.js, TypeScript, Tailwind CSS, and Framer Motion.

[Open Viva Boss](https://viva-boss.vercel.app/) · [GitHub Pages](https://samarkhan86.github.io/Viva-Boss/)

---

## AI Viva Engine (API-Key Powered)

The server-side examiner starts each live question and grading request with Gemini (`gemini-3.5-flash-lite` by default). If Gemini returns an HTTP error (4xx or 5xx) or takes more than five seconds, the server tries Groq (`openai/gpt-oss-20b`), if configured. Groq gets its own five seconds. The next request starts with Gemini again.

If Groq rejects the structured output with HTTP 400 `json_validate_failed`, the server retries that step once in JSON object mode within the same five-second deadline. The log shows `Groq=retrying`. Both formats must pass the same local validation. Repeating the most recently saved answer with the same question ID and text returns the saved result without grading it again.

A prepared question only needs a grading request. When no prepared question is available, generating a follow-up gets a separate time budget. Invalid content in successful responses never triggers Groq. During fallback, Groq may receive answers and relevant study excerpts.

- **Question preparation.** Once the first question is delivered, Gemini prepares the remaining questions in one background request. This request never calls Groq. The server keeps the questions private and picks the closest available difficulty after grading each answer. If preparation fails or the queue runs out, the examiner generates the next question on demand.
- **Source-Grounded Probing:** When study materials (PDF, TXT, or code) are uploaded, questions and grading are pinned to retrieved source chunks.
- **Structured Rubric Grading:** Evaluates answers across `accuracy`, `understanding`, `completeness`, and `clarity` using strict JSON schema output.
- **Server credentials.** Keep `GEMINI_API_KEY` and `GROQ_API_KEY` in the server environment.
- **Neural Voice Narration (ElevenLabs + Fallback):** Server-side `/api/speech/tts` uses `ELEVENLABS_API_KEY` (`eleven_flash_v2_5`, default voice `EXAVITQu4vr4xnSDxMaL` / Sarah) with in-memory repeat caching, same-origin enforcement, and per-IP rate limiting, falling back automatically to upgraded browser voices (`Google US English` / `Natural`).
- **Simulation.** Without a Gemini key, new sessions use labelled simulation. If the AI examiner fails, the live exam offers a retry or a fresh simulated viva. Retrying preserves the current AI session.

### Checking a fallback

Search for `[examiner]` in the terminal running `npm run dev` or in Vercel runtime logs. Match lines by `id` to follow a single operation, including its backup attempt. For example, these two lines show Gemini failing after 120 ms and Groq succeeding in another 310 ms.

```text
[examiner] id=2de073c9 operation=grading Gemini=failed http=503 code=UNAVAILABLE elapsedMs=120 Groq=calling
[examiner] id=2de073c9 operation=grading Groq=success elapsedMs=310
```

`Groq=failed` includes its own error code and elapsed time. `Groq=skipped` gives the reason, and `Groq=not_needed` means Gemini succeeded. `http=none` means there was no HTTP error status, for example when a local deadline expired or the returned JSON was invalid. The logs omit keys, prompts, student answers and raw provider responses.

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
| `/report/[reportId]` | Post-viva scorecard, rubric breakdown, and weak-spot takeaways |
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
   GROQ_API_KEY=your-groq-api-key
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

Vercel runs the full Next.js app, including the examiner, voice API and cookie-based workspaces. [GitHub Pages](https://samarkhan86.github.io/Viva-Boss/) redirects visitors to Vercel because these features require a server.

The [Pages workflow](.github/workflows/pages.yml) publishes only `.github/pages/` from `main`. If the production domain changes, update [the redirect](.github/pages/index.html) and the links in this README. Regular app updates only need a Vercel deployment.

- **Vercel environment variables.** Set `GEMINI_API_KEY` and `GROQ_API_KEY` in Project Settings → Environment Variables to enable both examiners. Redeploy after changing keys. Optional settings include `GEMINI_MODEL`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `ELEVENLABS_MODEL_ID`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- **Rollback:** Revert the offending commit on `main` and push to trigger an automatic Vercel redeploy:
  ```bash
  git revert <commit-sha> && git push origin main
  ```
