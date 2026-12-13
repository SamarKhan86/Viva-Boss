# Viva Boss demo

## Two-minute script

**0:00–0:20 · Problem**  
“Before a lab viva, most of us read notes or practise with a fixed question list. That rarely tells us what explanation we’ll get stuck on when someone asks a follow-up.”

**0:20–0:45 · Start the viva**  
“Viva Boss gives you a short practice exam before the real thing. I’ll choose DBMS joins, upload these lab notes, and start a two-question viva.” Show the mode label. In simulation, say “This is our offline practice rubric and curated DBMS question bank.” In AI mode, say “The examiner uses the extracted notes as context.”

**0:45–1:20 · Adaptive follow-up**  
Read the first question aloud with the speaker button. Dictate “A left join keeps all rows from the left table.” Review the transcript and submit. “I explained what a left join keeps, but left the comparison incomplete. It asks what happens to the right-table columns when there’s no match.” Answer “NULL” and submit. If speech fails, type both answers.

**1:20–1:46 · Revision**  
“Here’s the practice report, calculated from what I actually answered. I can see how I did by topic, open the question I struggled with, read a model answer and get a specific revision task.” Expand the first question and point out the gap.

**1:46–2:00 · Validation**  
“We’d check whether students can explain the missed concept more completely on a second attempt, then compare the rubric with feedback from a teaching assistant.”

## Architecture

```mermaid
flowchart LR
    Student[Student] --> Browser[Next.js practice UI]
    Browser -->|PDF or text| Upload[Server-side extraction]
    Browser -->|Text or edited dictation| Exam[Server-side exam state]
    Upload --> Store[(Local workspace or Supabase)]
    Exam --> Store
    Exam --> Examiner[OpenAI examiner or simulated rubric]
    Examiner --> Exam
    Exam --> Aggregate[Report aggregation]
    Aggregate --> Store
    Store --> Report[Practice report and history]
```

## Limitations and next steps

PDF extraction requires selectable text. Speech recognition depends on browser support and permissions. Simulated scoring uses keyword matches, and AI feedback is a practice assessment. Browser-scoped history keeps onboarding simple. Future work could add student accounts, longer-term topic trends, and rubric calibration against teaching assistant scores.

For a backup, finish the simulated viva before presenting and leave its report open in a second tab in the same browser.
