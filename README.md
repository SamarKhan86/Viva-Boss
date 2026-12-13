# Viva Boss

Turn one lab topic into a mock viva. An adaptive, voice-enabled AI viva examiner.

**Demo:** the built site is on the `gh-pages` branch. Once a repo admin enables Pages (Settings → Pages → Deploy from branch `gh-pages`), it is served at https://samarkhan86.github.io/openAI_workshop/

## Run

```bash
npm install
npm run dev        # http://localhost:3000/openAI_workshop/
npm run lint && npx tsc --noEmit
npm run build      # static export to out/
```

Set `NEXT_PUBLIC_BASE_PATH=""` to serve from the root instead of `/openAI_workshop`.

## Module 1: frontend (this branch)

| Route | What it does |
| --- | --- |
| `/` | Landing page with an interactive examiner preview |
| `/dashboard` | Stats, score trend, weak topics, revision, history, saved materials |
| `/setup` | Viva configuration that produces a `VivaConfig` |
| `/materials` | Study material upload (PDF, TXT, code, pasted notes/code/lab) |
| `/settings` | Theme and viva preferences |
| `/viva` | **Placeholder for Person 3.** Shows the config it receives |

Design system: `components/ui/` (shadcn/ui on Base UI, plus `theme-toggle`, `spinner`, `empty-state`) and `components/layout/`.

## Integration points

- **Shared types:** `types/viva.ts`. Coordinate changes with Person 4.
- **Person 2 (document processing):** set `NEXT_PUBLIC_DOC_API_URL`. The upload component POSTs multipart to `{URL}/documents` (`file`, or `text` + `kind`) and expects `{ materialId, topics[] }`. When it's unset, extraction is mocked and the UI says so.
- **Person 3 (live exam):** `/setup` stores the `VivaConfig` in `sessionStorage` under `vivaboss:config` (`loadVivaConfig()` in `lib/api.ts`), then navigates to `/viva/`. Replace `app/viva/page.tsx`.
- **Person 4 (analytics):** replace the body of `getDashboardData()` in `lib/api.ts`. Mock data lives in `lib/mock-data.ts`.
