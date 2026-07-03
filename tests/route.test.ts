import { describe, expect, it, vi } from "vitest";
import { MimoApiError } from "@/lib/processing/mimo";
import { readMimoApiKey } from "@/lib/processing/request";

vi.mock("@/lib/processing/pipeline", () => ({
  processVoiceReplacement: vi.fn()
}));

import { processVoiceReplacement } from "@/lib/processing/pipeline";
import { POST } from "@/app/api/process/route";

const processVoiceReplacementMock = vi.mocked(processVoiceReplacement);

describe("request helpers", () => {
  it("requires the API key to come from the x-mimo-api-key header", () => {
    const request = new Request("http://localhost/api/process", {
      headers: {
        "x-mimo-api-key": "client-key"
      }
    });

    expect(readMimoApiKey(request)).toBe("client-key");
  });

  it("rejects missing API keys", () => {
    const request = new Request("http://localhost/api/process");

    expect(() => readMimoApiKey(request)).toThrow("请先填写 Mimo API Key");
  });

  it("returns the upstream Mimo rate-limit status", async () => {
    processVoiceReplacementMock.mockRejectedValueOnce(
      new MimoApiError({
        label: "TTS",
        status: 429,
        body: JSON.stringify({
          error: {
            code: "429",
            message: "Too many requests",
            type: "limitation"
          }
        })
      })
    );

    const formData = new FormData();
    formData.append(
      "reference",
      new File(["voice"], "voice.wav", { type: "audio/wav" })
    );
    formData.append(
      "target",
      new File(["target"], "target.wav", { type: "audio/wav" })
    );

    const response = await POST({
      headers: new Headers({
        "x-mimo-api-key": "limited-key"
      }),
      formData: async () => formData
    } as Request);

    await expect(response.json()).resolves.toEqual({
      error: "Mimo TTS 请求被限流：请求过于频繁或额度暂时不可用，请稍后重试。"
    });
    expect(response.status).toBe(429);
  });
});
