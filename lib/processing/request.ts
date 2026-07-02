export function readMimoApiKey(request: Request) {
  const apiKey = request.headers.get("x-mimo-api-key")?.trim();

  if (!apiKey) {
    throw new Error("请先填写 Mimo API Key");
  }

  return apiKey;
}

export function isSupportedTargetMimeType(mimeType: string) {
  return mimeType.startsWith("audio/") || mimeType === "video/mp4";
}
