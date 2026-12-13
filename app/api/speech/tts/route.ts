import { NextResponse } from "next/server";

const ALLOWED_VOICES = new Set(["Kore", "Charon", "Puck", "Aoede", "Fenrir", "Leda"]);
const MAX_TEXT_LENGTH = 1000;
const TTS_TIMEOUT_MS = 25000;

function pcmToWav(pcm: Buffer, sampleRate = 24000, channels = 1, bitsPerSample = 16): Buffer {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([header, pcm]);
}

function parseSampleRate(mimeType: string): number {
  const match = /rate=(\d+)/i.exec(mimeType);
  const parsed = match ? Number(match[1]) : 24000;
  return Number.isFinite(parsed) && parsed >= 8000 && parsed <= 48000 ? parsed : 24000;
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_TTS_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "tts_unconfigured" }, { status: 503 });
  }

  let body: { text?: unknown; voiceName?: unknown };
  try {
    body = (await request.json()) as { text?: unknown; voiceName?: unknown };
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) {
    return NextResponse.json({ error: "text_required" }, { status: 400 });
  }

  const clippedText = text.slice(0, MAX_TEXT_LENGTH);
  const voiceName =
    typeof body.voiceName === "string" && ALLOWED_VOICES.has(body.voiceName)
      ? body.voiceName
      : "Kore";

  const model = process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const signal = AbortSignal.timeout(TTS_TIMEOUT_MS);

  try {
    const upstream = await fetch(endpoint, {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: clippedText }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      }),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: upstream.status === 429 ? "tts_rate_limited" : "tts_upstream_error" },
        { status: upstream.status === 429 ? 503 : 502 }
      );
    }

    const payload = (await upstream.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            inlineData?: { data?: string; mimeType?: string };
          }>;
        };
      }>;
    };

    const inlineData = payload.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)
      ?.inlineData;

    if (!inlineData?.data) {
      return NextResponse.json({ error: "tts_empty_audio" }, { status: 502 });
    }

    const rawBuffer = Buffer.from(inlineData.data, "base64");
    const mimeType = inlineData.mimeType || "audio/L16;rate=24000";
    const isPcm = /pcm|audio\/l16/i.test(mimeType);
    const audioBuffer = isPcm ? pcmToWav(rawBuffer, parseSampleRate(mimeType)) : rawBuffer;
    const contentType = isPcm ? "audio/wav" : mimeType;

    return new Response(new Uint8Array(audioBuffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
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
