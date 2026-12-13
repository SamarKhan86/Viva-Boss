# Viva Boss · Examiner API

Use Node 24 with a writable persistent disk. From the repository root run
`npm ci`, then `npm run dev`. This module serves API routes only. Run
`npm test`, `npm run typecheck` and `npm run build` to verify changes.

Run `npm run setup:openai` in a private terminal to enter a hidden key. The command checks model access without generating a completion before saving a new key in .env.local. Existing keys are checked without replacement. Restart the server after setup.

Set OPENAI_API_KEY in the server environment or ignored .env.local for live
sessions. OPENAI_MODEL defaults to gpt-4.1-mini and must support strict JSON
schema output. Never use a NEXT_PUBLIC_ prefix. Each model call times out after
15 seconds. Grading precedes the next question. A malformed or duplicate
question can trigger one regeneration. Live failures never switch to demo.

Set demo to true to exercise the UI offline. Always display the provider
SIMULATED_DEMO prominently. Demo scores measure unique word count only and
must never be used to assess students. Live sessions return provider openai.
Only live sessions send excerpts, questions and student data to OpenAI.

## Calling the API

Send same-origin requests and preserve the HttpOnly viva cookie between calls.
Use JSON except for file uploads. Successful requests return HTTP 200. The
examples below run in order in a browser on the same origin. Use one of the
alternative actions per question.

```js
async function post(path, data) {
  const upload = data instanceof FormData
  const r = await fetch('/api/' + path, {
    method: 'POST',
    headers: upload ? {} : {'Content-Type': 'application/json'},
    body: upload ? data : JSON.stringify(data)
  })
  const result = await r.json()
  if (!r.ok) throw Error(result.error)
  return result
}

const material = await post('materials/upload', {
  name: 'DSA notes', kind: 'notes',
  content: '# Stacks\nStacks follow LIFO. Push adds the top item. Pop removes it.'
})
const first = await post('viva/start', {
  subject: 'Data structures', topic: 'Stacks', difficulty: 'medium',
  personality: 'friendly', mode: 'practice', questionCount: 2,
  durationSeconds: 300, materialId: material.materialId,
  misconceptions: ['Confuses FIFO and LIFO'], demo: true
})
const ids = s => ({sessionId: s.sessionId, questionId: s.question.questionId})
const hint = await post('viva/answer', {...ids(first), action: 'hint'})
const clarification = await post('viva/answer', {
  ...ids(first), action: 'clarify', answer: 'Which operation do you mean?'
})
const second = await post('viva/answer', {
  ...ids(first), answer: 'A stack removes the most recently added item first.'
})
if (second.question) await post('viva/skip', ids(second))
const final = await post('viva/finish', {sessionId: first.sessionId})
console.log(final.report)
```

### POST /api/viva/start

Body is VivaConfig in types/viva.ts. Only subject (1–100 characters) and
topic (1–150) are required. Omit materialId for topic-only sessions.

| Optional field | Values | Default |
|---|---|---|
| difficulty | easy, medium, hard | medium |
| personality | friendly, strict, technical, adaptive | adaptive |
| mode | practice, examination | practice |
| questionCount | integer 1–30 | 5 |
| durationSeconds | integer 30–7200 | 600 |
| misconceptions | up to eight strings of 1–150 characters | [] |
| materialId | owned UUID | absent |
| demo | boolean | false |

All viva routes return the same envelope. This is an illustrative first turn.

```json
{
  "sessionId": "bd5126b1-0790-4431-8d3c-a6d545062c55",
  "provider": "SIMULATED_DEMO",
  "status": "active",
  "expiresAt": 1800000000000,
  "progress": 0,
  "questionCount": 2,
  "question": {
    "questionId": "a4385694-e59b-4fdb-ae9e-f559109ecbd6",
    "text": "[SIMULATED] Please explain the definition of Stacks using excerpt 0.",
    "concept": "definition",
    "difficulty": "medium",
    "source": {
      "materialId": "1e08344a-4923-4808-b4ea-9ee364569a11",
      "page": 1, "section": "Stacks", "chunk": 0
    }
  }
}
```

### POST /api/viva/answer, /api/viva/skip and /api/viva/finish

- Answer takes both UUIDs and a trimmed answer of 1–4000 characters.
  Optional action defaults to answer. The hint and clarify actions return
  message without advancing. A clarification request may use the answer field.
  Examination mode forbids hints and withholds evaluation until completion.
- Practice returns evaluation immediately. Its rubric contains accuracy,
  understanding, completeness and clarity, each 0–100. overallScore is the
  rounded weighted sum using 40%, 30%, 20% and 10%. Scores of 80 or more move
  up one level and scores below 50 move down one, bounded at easy and hard.
  Other fields include recommendedDifficulty, correctConcepts, missingConcepts,
  misconceptions, modelAnswer, feedback and topicTags.
- Skip takes only both UUIDs. It consumes a turn, contributes zero to the mean
  and leaves difficulty unchanged. progress counts consumed turns.
- Finish takes only sessionId and is idempotent. The timer starts after the
  first question. expiresAt is Unix milliseconds. A late submission closes the
  session on receipt. Clients can call finish when their countdown ends.
- Completion sets status to completed and question to null. report contains
  reason (count, timeout or manual), turns (question, answer, evaluation),
  covered, uncovered, misconceptions and overallScore. Skips have null answer
  and evaluation. The mean includes consumed turns only and is null before
  any turn. Unanswered questions are excluded.

### POST /api/materials/upload

Send one multipart file field named file, or JSON with content, optional name
and kind (notes, lab or code). Pasted code also needs language.

```js
const source = await post('materials/upload', {
  kind: 'code', language: 'C', name: 'square.c',
  content: 'int square(int x) { return x * x; }'
})
const viva = await post('viva/start', {
  subject: 'C', topic: 'Function square', personality: 'technical',
  materialId: source.materialId, demo: true
})
// Alternatively, given a browser File named selectedFile
const form = new FormData()
form.append('file', selectedFile)
await post('materials/upload', form)
```

Supported files include PDF, UTF-8 TXT, C (.c/.h), C++ (.cpp/.cc/.cxx/.hpp),
Java, Python and JavaScript (.js/.mjs/.cjs). Code is treated as text throughout.
Limits are 5 MiB per file, 150 PDF pages, 600,000 extracted characters and
2,000 chunks. Image-only PDFs need external OCR. Mixed PDFs retain page
numbers but image-only pages have no searchable text. Heading, formula and
keyword extraction are heuristic. Multi-column layouts may lose reading order.

Returns materialId, topics and metadata (name, kind, optional language,
pageCount, chunkCount, subtopics, formulas and concepts).

### GET and DELETE /api/materials/[id]

GET accepts ?topic=Stacks for up to three ranked passages or ?chunk=0 for
one exact citation. It returns upload metadata plus kind, optional language
and sources. Each source has text, section, one-based page and zero-based
chunk. Plain text uses page 1. Internally getMaterialContext(materialId, topic)
requires the current owner context. Matching uses heading and text tokens.
An unrelated text query returns empty sources. Starting without a match fails.
Live material questions must cite an existing chunk with a verbatim substring.
This check verifies provenance only. Review model interpretations for accuracy.

DELETE returns {"deleted":true}. It removes the extraction. Existing exam
history retains questions and evaluations. Finish active sessions before
deleting their source because subsequent grading needs the citation.

### Errors and retries

Errors use {"error":"code"}. Expect 400 for invalid input, 403 for disallowed
origin or hints, 404 for missing or unowned records, 409 for stale questions,
413 for limits, 415 for unsupported types, 422 for unreadable material or
unsupported evidence, 429 for throttling, 502 for invalid model output, 503
for missing credentials or provider capacity and 504 for timeout. A failed
model call leaves the turn unchanged. Retry with the same questionId.
Concurrent requests may incur two model calls but only one can commit.

## Person 4 integration

The starter repository had no authentication or database contract. The
single-host adapter in lib/viva/store.ts uses Node SQLite in VIVA_DATA_DIR
(default .viva). Back it with persistent storage. The browser receives a
random 24-hour bearer cookie. Only its SHA-256 digest is stored as owner.
Set VIVA_ORIGIN to the exact public HTTPS origin behind a reverse proxy.
The basic fixed window permits 30 requests per owner and 240 globally per minute.

For account integration, supply a verified server principal in handle() via
identity.run. Never trust a submitted user ID. Preserve owner filtering on
every read and delete, and atomic version comparison on save. Keep private
State server-side and expose only the view projection. Use shared storage and
distributed limits for multiple instances. Add account retention and cleanup
before production use. Cookie expiry alone does not remove database rows.
