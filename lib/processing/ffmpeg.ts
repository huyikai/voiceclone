import ffmpeg from "fluent-ffmpeg";

export function extractAudioFromVideo(inputPath: string, outputPath: string) {
  return new Promise<void>((resolve, reject) => {
    ffmpeg(inputPath)
      .noVideo()
      .audioCodec("pcm_s16le")
      .audioChannels(1)
      .audioFrequency(16000)
      .format("wav")
      .on("end", () => resolve())
      .on("error", (error) => reject(new Error(`ffmpeg 提取音轨失败: ${error.message}`)))
      .save(outputPath);
  });
}

export function normalizeAudio(inputPath: string, outputPath: string) {
  return new Promise<void>((resolve, reject) => {
    ffmpeg(inputPath)
      .noVideo()
      .audioCodec("pcm_s16le")
      .audioChannels(1)
      .audioFrequency(16000)
      .format("wav")
      .on("end", () => resolve())
      .on("error", (error) => reject(new Error(`ffmpeg 音频预处理失败: ${error.message}`)))
      .save(outputPath);
  });
}

// 保留原采样率和声道，仅转封装为 wav，尽量不损失参考音色质量
export function convertAudioToWav(inputPath: string, outputPath: string) {
  return new Promise<void>((resolve, reject) => {
    ffmpeg(inputPath)
      .noVideo()
      .audioCodec("pcm_s16le")
      .format("wav")
      .on("end", () => resolve())
      .on("error", (error) =>
        reject(new Error(`ffmpeg 参考音频转换失败: ${error.message}`))
      )
      .save(outputPath);
  });
}

export function mergeAudioWithVideo({
  videoPath,
  audioPath,
  outputPath
}: {
  videoPath: string;
  audioPath: string;
  outputPath: string;
}) {
  return new Promise<void>((resolve, reject) => {
    ffmpeg()
      .input(videoPath)
      .input(audioPath)
      .outputOptions([
        "-map 0:v:0",
        "-map 1:a:0",
        "-c:v copy",
        "-c:a aac",
        "-shortest"
      ])
      .on("end", () => resolve())
      .on("error", (error) => reject(new Error(`ffmpeg 视频合并失败: ${error.message}`)))
      .save(outputPath);
  });
}
