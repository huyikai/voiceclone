import { describe, expect, it, vi } from "vitest";
import { callMimoAsr, callMimoVoiceClone, MimoApiError } from "@/lib/processing/mimo";

describe("Mimo API client", () => {
  it("calls ASR with mimo-v2.5-asr and api-key header", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: "你好，欢迎使用开源配音工具。"
            }
          }
        ]
      })
    });

    const result = await callMimoAsr({
      apiKey: "test-key",
      audio: Buffer.from("audio"),
      mimeType: "audio/wav",
      fetcher: fetchMock
    });

    expect(result.text).toBe("你好，欢迎使用开源配音工具。");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.xiaomimimo.com/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "api-key": "test-key",
          "Content-Type": "application/json"
        })
      })
    );
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.model).toBe("mimo-v2.5-asr");
    expect(body.messages[0].content[0]).toEqual(
      expect.objectContaining({
        type: "input_audio"
      })
    );
  });

  it("calls voiceclone TTS with mimo-v2.5-tts-voiceclone and cloned voice data url", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              audio: {
                data: Buffer.from("new-audio").toString("base64")
              }
            }
          }
        ]
      })
    });

    const result = await callMimoVoiceClone({
      apiKey: "test-key",
      text: "需要合成的字幕",
      referenceAudio: Buffer.from("voice"),
      referenceMimeType: "audio/mpeg",
      fetcher: fetchMock
    });

    expect(result.audio.toString()).toBe("new-audio");
    expect(result.mimeType).toBe("audio/wav");
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.model).toBe("mimo-v2.5-tts-voiceclone");
    expect(body.audio.voice).toMatch(/^data:audio\/mpeg;base64,/);
    expect(body.audio.format).toBe("wav");
    expect(body.messages).toEqual([
      {
        role: "user",
        content: ""
      },
      {
        role: "assistant",
        content: "需要合成的字幕"
      }
    ]);
  });

  it("throws readable errors when Mimo returns a non-200 response", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => "invalid key"
    });

    await expect(
      callMimoAsr({
        apiKey: "bad-key",
        audio: Buffer.from("audio"),
        mimeType: "audio/wav",
        fetcher: fetchMock
      })
    ).rejects.toThrow("Mimo ASR 请求失败: 401 invalid key");
  });

  it("throws a typed rate-limit error when Mimo returns 429", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      text: async () =>
        JSON.stringify({
          error: {
            code: "429",
            message: "Too many requests",
            type: "limitation"
          }
        })
    });

    await expect(
      callMimoVoiceClone({
        apiKey: "limited-key",
        text: "需要合成的字幕",
        referenceAudio: Buffer.from("voice"),
        referenceMimeType: "audio/mpeg",
        fetcher: fetchMock,
        retryDelaysMs: []
      })
    ).rejects.toMatchObject({
      name: "MimoApiError",
      status: 429,
      code: "429",
      type: "limitation",
      message:
        "Mimo TTS 请求被限流：请求过于频繁或额度暂时不可用，请稍后重试。"
    } satisfies Partial<MimoApiError>);
  });

  it("retries transient Mimo rate-limit responses before failing the request", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        text: async () =>
          JSON.stringify({
            error: {
              code: "429",
              message: "Too many requests",
              type: "limitation"
            }
          })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                audio: {
                  data: Buffer.from("new-audio").toString("base64")
                }
              }
            }
          ]
        })
      });

    const result = await callMimoVoiceClone({
      apiKey: "limited-key",
      text: "需要合成的字幕",
      referenceAudio: Buffer.from("voice"),
      referenceMimeType: "audio/mpeg",
      fetcher: fetchMock,
      retryDelaysMs: [0]
    });

    expect(result.audio.toString()).toBe("new-audio");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
