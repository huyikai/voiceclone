import { NextResponse } from "next/server";
import { MimoApiError } from "@/lib/processing/mimo";
import { processVoiceReplacement } from "@/lib/processing/pipeline";
import { isSupportedTargetMimeType, readMimoApiKey } from "@/lib/processing/request";

export const runtime = "nodejs";
export const maxDuration = 300;

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  try {
    const apiKey = readMimoApiKey(request);
    const formData = await request.formData();
    const referenceFile = formData.get("reference") as File | null;
    const targetFile = formData.get("target") as File | null;

    if (!referenceFile || !(referenceFile instanceof File)) {
      return jsonError("请上传参考音色音频");
    }

    if (!targetFile || !(targetFile instanceof File)) {
      return jsonError("请上传目标音频或 MP4 视频");
    }

    if (!referenceFile.type.startsWith("audio/")) {
      return jsonError("参考音色必须是音频文件");
    }

    if (!isSupportedTargetMimeType(targetFile.type)) {
      return jsonError("目标文件仅支持音频或 MP4 视频");
    }

    const result = await processVoiceReplacement({
      apiKey,
      referenceFile,
      targetFile
    });

    return new NextResponse(new Uint8Array(result.buffer), {
      headers: {
        "Content-Type": result.mimeType,
        "Content-Disposition": `attachment; filename="${result.filename}"`,
        "X-Transcript": encodeURIComponent(result.transcript)
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "处理失败";
    const status = error instanceof MimoApiError ? error.status : 500;
    return jsonError(message, status);
  }
}
