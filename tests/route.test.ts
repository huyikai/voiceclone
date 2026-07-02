import { describe, expect, it } from "vitest";
import { readMimoApiKey } from "@/lib/processing/request";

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
});
