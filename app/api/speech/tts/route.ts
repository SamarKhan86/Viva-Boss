import { NextResponse } from "next/server";

const MAX_TEXT_LENGTH = 1000;
const TTS_TIMEOUT_MS = 12000;

export async function POST(request: Request) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "tts_unconfigured" }, { status: 503 });
  }

  let body: { text?: unknown };
  try {
    body = (await request.json()) as { text?: unknown };
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) {
    return NextResponse.json({ error: "text_required" }, { status: 400 });
  }

  const clippedText = text.slice(0, MAX_TEXT_LENGTH);
  const voiceId = process.env.ELEVENLABS_VOICE_ID || "EXAVITQu4vr4xnSDxMaL";
  const modelId = process.env.ELEVENLABS_MODEL_ID || "eleven_flash_v2_5";
  const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`;

  const signal = AbortSignal.timeout(TTS_TIMEOUT_MS);

  try {
    const upstream = await fetch(endpoint, {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
        "xi-api-key": apiKey,
      },
      body: JSON.stringify({
        text: clippedText,
        model_id: modelId,
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
        },
      }),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: upstream.status === 429 ? "tts_rate_limited" : "tts_upstream_error" },
        { status: upstream.status === 429 ? 503 : 502 }
      );
    }

    const audioBuffer = await upstream.arrayBuffer();
    if (audioBuffer.byteLength === 0) {
      return NextResponse.json({ error: "tts_empty_audio" }, { status: 502 });
    }

    return new Response(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json(
      { error: signal.aborted ? "tts_timeout" : "tts_request_failed" },
      { status: signal.aborted ? 504 : 502 }
    );
  }
}
