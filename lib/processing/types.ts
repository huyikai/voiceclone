export const PROCESS_STEPS = [
  "准备文件",
  "提取音轨",
  "ASR识别中",
  "TTS合成中",
  "视频合并中",
  "完成"
] as const;

export type ProcessStep = (typeof PROCESS_STEPS)[number];

export type MimoAsrResult = {
  text: string;
};

export type MimoVoiceCloneResult = {
  audio: Buffer;
  mimeType: string;
};

export type ProcessResult = {
  buffer: Buffer;
  mimeType: string;
  filename: string;
  transcript: string;
};
