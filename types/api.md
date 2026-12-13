# Viva Boss API contracts

JSON errors have an `error` string. All session, material and report access is scoped to the browser's HTTP-only workspace cookie. Obtain it on app load with `GET /api/workspace` before starting other requests.

| Method and path | Request | Response |
| --- | --- | --- |
| GET /api/workspace | | `{ simulation: boolean }` |
| POST /api/materials | Multipart `file` | `{ materialId, name, characters }` |
| POST /api/sessions | `VivaConfig` | `SessionProgress` with `sessionId` and current question |
| POST /api/sessions/:sessionId/answers | `{ questionId, answer }` | `SessionProgress` with feedback and either the next question or `reportId` |
| GET /api/reports | | `{ reports: FinalReport[] }` |
| GET /api/reports/:reportId | | `FinalReport` |
| DELETE /api/workspace | | `{ deleted: true }` |

Pass `materialId` from upload into configuration. Submit the current `questionId` with every answer. Use the returned `reportId` to navigate to `/report/:reportId`. An idempotent replay of the most recent answer returns the current progress. Stale or conflicting submissions return HTTP 409. The server assigns IDs, timestamps, scores and completion state.
