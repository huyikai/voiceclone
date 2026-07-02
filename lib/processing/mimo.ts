import type { MimoAsrResult, MimoVoiceCloneResult } from "@/lib/processing/types";

const MIMO_CHAT_COMPLETIONS_URL =
  "https://api.xiaomimimo.com/v1/chat/completions";

type Fetcher = typeof fetch;

function toDataUrl(buffer: Buffer, mimeType: string) {
  return `data:${mimeType};base64,${buffer.toString("base64")}`;
}

function extractText(payload: unknown) {
  const response = payload as {
    choices?: Array<{ message?: { content?: unknown } }>;
  };
  const content = response.choices?.[0]?.message?.content;

  if (typeof content === "string") {
    return content.trim();
  }

  if (Array.isArray(content)) {
    return content
      .map((item) => {
        if (typeof item === "string") {
          return item;
        }
        if (
          item &&
          typeof item === "object" &&
          "text" in item &&
          typeof item.text === "string"
        ) {
          return item.text;
        }
        return "";
      })
      .join("")
      .trim();
  }

  return "";
}

async function assertMimoOk(response: Response, label: string) {
  if (response.ok) {
    return;
  }

  const text = await response.text();
  throw new Error(`Mimo ${label} 请求失败: ${response.status} ${text}`);
}

export async function callMimoAsr({
  apiKey,
  audio,
  mimeType,
  fetcher = fetch
}: {
  apiKey: string;
  audio: Buffer;
  mimeType: string;
  fetcher?: Fetcher;
}): Promise<MimoAsrResult> {
  const response = await fetcher(MIMO_CHAT_COMPLETIONS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": apiKey
    },
    body: JSON.stringify({
      model: "mimo-v2.5-asr",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "input_audio",
              input_audio: {
                data: toDataUrl(audio, mimeType)
              }
            }
          ]
        }
      ]
    })
  });

  await assertMimoOk(response, "ASR");
  const payload = await response.json();
  const text = extractText(payload);

  if (!text) {
    throw new Error("Mimo ASR 未返回可用文本");
  }

  return { text };
}

export async function callMimoVoiceClone({
  apiKey,
  text,
  referenceAudio,
  referenceMimeType,
  fetcher = fetch
}: {
  apiKey: string;
  text: string;
  referenceAudio: Buffer;
  referenceMimeType: string;
  fetcher?: Fetcher;
}): Promise<MimoVoiceCloneResult> {
  const response = await fetcher(MIMO_CHAT_COMPLETIONS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": apiKey
    },
    body: JSON.stringify({
      model: "mimo-v2.5-tts-voiceclone",
      messages: [
        {
          role: "user",
          content: text
        }
      ],
      audio: {
        voice: toDataUrl(referenceAudio, referenceMimeType),
        format: "mp3"
      }
    })
  });

  await assertMimoOk(response, "TTS");
  const payload = (await response.json()) as {
    choices?: Array<{ message?: { audio?: { data?: string } } }>;
  };
  const data = payload.choices?.[0]?.message?.audio?.data;

  if (!data) {
    throw new Error("Mimo TTS 未返回音频数据");
  }

  return {
    audio: Buffer.from(data, "base64"),
    mimeType: "audio/mpeg"
  };
}
