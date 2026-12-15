# Browser Compatibility — Viva Boss Live Examination

Students can type answers if their browser lacks speech recognition or they prefer to keep the microphone off.

The live room at `/viva` uses the native pointer and requires fullscreen in both modes. Moving to the top center brings up an exit prompt. If the browser exits fullscreen first, the questions stay hidden until you return to fullscreen or choose **End viva**. The timer keeps running during the prompt. The separate `/practice` page works without fullscreen.

## Support Matrix

| Browser | Speech Recognition (`en-US`, `en-IN`, `hi-IN`) | Speech Synthesis (AI Voice) | Fullscreen API | Fallback Behavior |
|---|---|---|---|---|
| **Chrome (Desktop 90+)** | Full (`webkitSpeechRecognition`) | Full | Full | N/A |
| **Microsoft Edge (90+)** | Full (`webkitSpeechRecognition`) | Full (Natural voices available) | Full | N/A |
| **Safari (Desktop 14.1+)** | Partial (requires user gesture; `hi-IN` depends on OS Siri/Dictation packs) | Full | Full | Text input remains active if recognition errors |
| **Firefox (Desktop)** | Not supported | Full | Full | Shows unsupported notice; text input & AI narration remain active |
| **Chrome on Android** | Full | Full | Full | N/A |
| **Safari on iOS (14.5+)** | Partial (user gesture required; continuous mode may stop on pause) | Full (must be triggered after user interaction) | Limited (iPhone Safari restricts element fullscreen) | Text input & Replay button work reliably |

## Permission & Privacy Guarantees

1. **Explicit Permission:** Microphone access is requested only when the user clicks **Enable Microphone** or **Start Mic**.
2. **No Raw Audio Storage:** `getUserMedia({ audio: true })` is used solely to verify permission and is immediately stopped (`track.stop()`); raw audio blobs are never saved in `sessionStorage`, `localStorage`, or uploaded by default.
3. **Echo Prevention:** The microphone is automatically stopped before the AI examiner narrates a question and remains disabled while `SpeechSynthesis` is speaking.
4. If the examiner is unreachable, choose **Retry** to keep the current session or **Start new simulated viva** to begin a separate session.
