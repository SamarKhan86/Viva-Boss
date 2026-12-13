# Viva Boss

Viva Boss runs an adaptive mock lab viva and turns recorded answers into a personalised practice report. Reports are practice assessments for revision.

## Run locally

Use Node.js 22 or later.

```sh
npm ci
npm run dev
```

Open [the local app](http://localhost:3000). Start with **DBMS joins** and download the sample notes from the home screen. With no API key, the app runs in **Simulated practice**. For other topics, simulation asks general practice questions and uses simple text matching. For DBMS joins, the built-in question bank adapts to the concepts found in the answer. The DBMS simulation demonstrates document upload and extraction alongside its curated questions. AI mode uses extracted document text to generate questions.

The browser can read questions aloud and dictate answers when speech features are available. Dictation uses the browser's speech service and the result is editable. Use text input if speech or microphone permissions are unavailable.

## Server integrations

Copy `.env.example` to `.env.local`. Set `OPENAI_API_KEY` and optionally `OPENAI_MODEL` to enable live question generation and evaluation. AI mode sends the topic, answers, and extracted notes to OpenAI. Use server-only variables.

Local development uses a single Next.js process and stores workspace JSON under `.data/`. For Supabase, apply [the migration](supabase/001_viva_workspaces.sql) and set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The server stores questions, answers, documents and reports in one versioned workspace record. Browser access uses an opaque HTTP-only cookie, so no account setup is required. History is scoped to that browser. **Delete stored data** under History removes the workspace's uploads, exams and reports.

For Vercel, import the GitHub repository and create a **Preview** from `feature/analytics`. Set both Supabase variables in the Preview environment for durable serverless persistence. Omit the OpenAI key for a simulated preview or set it for a team-controlled testing environment. Before a wider AI rollout, add authentication and usage limits to manage API spend.

## Integration

[Shared API contracts](types/api.md) define how to pass material, session, question and report IDs. Shared TypeScript interfaces live in [types/viva.ts](types/viva.ts). Workspace mutations use revision checks, and the server verifies the current question before accepting an answer. Module branches are `feature/frontend`, `feature/ai-engine`, `feature/live-exam` and `feature/analytics`. Coordinate edits to shared dependencies and routes in pull requests.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

With the app running locally, run `VIVA_TEST_URL=http://localhost:3000 npm test` to exercise PDF extraction, adaptive questions, reports, session isolation, and deletion. The HTTP test creates and deletes its own browser workspace.

[Two-minute demo and architecture](PRESENTATION.md)

The integration on `feature/analytics` uses the examiner's generation and grading logic from `feature/ai-engine`, the browser dictation hook from `feature/live-exam`, and the drag-and-drop and paste flows from `feature/frontend`. The teammate branches expose distinct provisional APIs, so this branch adapts the modules to one server contract and one report store.
