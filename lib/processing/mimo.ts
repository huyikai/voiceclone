import type { MimoAsrResult, MimoVoiceCloneResult } from "@/lib/processing/types";

const MIMO_CHAT_COMPLETIONS_URL =
  "https://api.xiaomimimo.com/v1/chat/completions";

type Fetcher = typeof fetch;

const DEFAULT_RETRY_DELAYS_MS = [800, 1600];

type MimoErrorPayload = {
  error?: {
    code?: string;
    message?: string;
    type?: string;
  };
};

export class MimoApiError extends Error {
  status: number;
  code?: string;
  type?: string;

  constructor({
    label,
    status,
    body
  }: {
    label: string;
    status: number;
    body: string;
  }) {
    const payload = parseMimoErrorPayload(body);
    const friendlyMessage =
      status === 429
        ? `Mimo ${label} 请求被限流：请求过于频繁或额度暂时不可用，请稍后重试。`
        : `Mimo ${label} 请求失败: ${status} ${body}`;

    super(friendlyMessage);
    this.name = "MimoApiError";
    this.status = status;
    this.code = payload?.error?.code;
    this.type = payload?.error?.type;
  }
}

function toDataUrl(buffer: Buffer, mimeType: string) {
  return `data:${mimeType};base64,${buffer.toString("base64")}`;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableMimoStatus(status: number) {
  return status === 429 || status === 503;
}

async function fetchWithRetry(
  fetcher: Fetcher,
  input: Parameters<Fetcher>[0],
  init: Parameters<Fetcher>[1],
  retryDelaysMs: number[]
) {
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetcher(input, init);

    if (!isRetryableMimoStatus(response.status) || attempt >= retryDelaysMs.length) {
      return response;
    }

    await wait(retryDelaysMs[attempt]);
  }
}

function parseMimoErrorPayload(body: string): MimoErrorPayload | null {
  try {
    const payload = JSON.parse(body) as MimoErrorPayload;
    return payload && typeof payload === "object" ? payload : null;
  } catch {
    return null;
  }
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
  throw new MimoApiError({
    label,
    status: response.status,
    body: text
  });
}

export async function callMimoAsr({
  apiKey,
  audio,
  mimeType,
  fetcher = fetch,
  retryDelaysMs = DEFAULT_RETRY_DELAYS_MS
}: {
  apiKey: string;
  audio: Buffer;
  mimeType: string;
  fetcher?: Fetcher;
  retryDelaysMs?: number[];
}): Promise<MimoAsrResult> {
  const response = await fetchWithRetry(
    fetcher,
    MIMO_CHAT_COMPLETIONS_URL,
    {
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
        ],
        asr_options: {
          language: "auto"
        }
      })
    },
    retryDelaysMs
  );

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
  fetcher = fetch,
  retryDelaysMs = DEFAULT_RETRY_DELAYS_MS
}: {
  apiKey: string;
  text: string;
  referenceAudio: Buffer;
  referenceMimeType: string;
  fetcher?: Fetcher;
  retryDelaysMs?: number[];
}): Promise<MimoVoiceCloneResult> {
  const response = await fetchWithRetry(
    fetcher,
    MIMO_CHAT_COMPLETIONS_URL,
    {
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
            content: ""
          },
          {
            role: "assistant",
            content: text
          }
        ],
        audio: {
          voice: toDataUrl(referenceAudio, referenceMimeType),
          format: "wav"
        }
      })
    },
    retryDelaysMs
  );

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
    mimeType: "audio/wav"
  };
}
