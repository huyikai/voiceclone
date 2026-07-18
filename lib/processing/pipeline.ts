import { join } from "node:path";
import { saveUploadedFile, readFileBuffer } from "@/lib/processing/files";
import {
  convertAudioToWav,
  extractAudioFromVideo,
  mergeAudioWithVideo,
  normalizeAudio
} from "@/lib/processing/ffmpeg";
import { callMimoAsr, callMimoVoiceClone } from "@/lib/processing/mimo";
import type { ProcessResult } from "@/lib/processing/types";
import { withTempWorkspace } from "@/lib/processing/temp-files";

export async function processVoiceReplacement({
  apiKey,
  referenceFile,
  targetFile
}: {
  apiKey: string;
  referenceFile: File;
  targetFile: File;
}): Promise<ProcessResult> {
  return withTempWorkspace(async ({ dir }) => {
    const referenceInputPath = await saveUploadedFile(
      referenceFile,
      dir,
      "reference-input",
      ".bin"
    );
    // Mimo voice clone 只支持 wav/mp3 参考音频，统一转成 wav
    const referencePath = join(dir, "reference.wav");
    await convertAudioToWav(referenceInputPath, referencePath);
    const targetPath = await saveUploadedFile(
      targetFile,
      dir,
      "target-input",
      ".bin"
    );
    const normalizedTargetAudioPath = join(dir, "target.wav");
    const isVideo = targetFile.type === "video/mp4";

    if (isVideo) {
      await extractAudioFromVideo(targetPath, normalizedTargetAudioPath);
    } else {
      await normalizeAudio(targetPath, normalizedTargetAudioPath);
    }

    const targetAudio = await readFileBuffer(normalizedTargetAudioPath);
    const { text } = await callMimoAsr({
      apiKey,
      audio: targetAudio,
      mimeType: "audio/wav"
    });

    const referenceAudio = await readFileBuffer(referencePath);
    const cloned = await callMimoVoiceClone({
      apiKey,
      text,
      referenceAudio,
      referenceMimeType: "audio/wav"
    });

    if (!isVideo) {
      return {
        buffer: cloned.audio,
        mimeType: cloned.mimeType,
        filename: "voiceclone-output.wav",
        transcript: text
      };
    }

    const clonedAudioPath = join(dir, "cloned.wav");
    const outputVideoPath = join(dir, "output.mp4");
    await import("node:fs/promises").then(({ writeFile }) =>
      writeFile(clonedAudioPath, cloned.audio)
    );
    await mergeAudioWithVideo({
      videoPath: targetPath,
      audioPath: clonedAudioPath,
      outputPath: outputVideoPath
    });

    return {
      buffer: await readFileBuffer(outputVideoPath),
      mimeType: "video/mp4",
      filename: "voiceclone-output.mp4",
      transcript: text
    };
  });
}
