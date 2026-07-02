"use client";

import * as React from "react";
import {
  CheckCircle2,
  Download,
  FileAudio,
  FileVideo,
  KeyRound,
  Loader2,
  Mic2,
  PlayCircle,
  ShieldCheck,
  Upload
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/components/ui/use-toast";

const STORAGE_KEY = "mimo-api-key";

const STEPS = [
  { label: "准备文件", progress: 12 },
  { label: "提取中", progress: 28 },
  { label: "ASR识别中", progress: 48 },
  { label: "TTS合成中", progress: 68 },
  { label: "视频合并中", progress: 86 },
  { label: "完成", progress: 100 }
] as const;

type ResultState = {
  url: string;
  mimeType: string;
  filename: string;
  transcript: string;
};

function formatFileLabel(file: File | null) {
  if (!file) {
    return "未选择文件";
  }

  const sizeMb = file.size / 1024 / 1024;
  return `${file.name} · ${sizeMb.toFixed(2)} MB`;
}

export default function Home() {
  const [apiKey, setApiKey] = React.useState("");
  const [referenceFile, setReferenceFile] = React.useState<File | null>(null);
  const [targetFile, setTargetFile] = React.useState<File | null>(null);
  const [result, setResult] = React.useState<ResultState | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [activeStep, setActiveStep] = React.useState(0);

  React.useEffect(() => {
    setApiKey(window.localStorage.getItem(STORAGE_KEY) || "");
  }, []);

  React.useEffect(() => {
    if (apiKey) {
      window.localStorage.setItem(STORAGE_KEY, apiKey);
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, [apiKey]);

  React.useEffect(() => {
    if (!isProcessing) {
      return;
    }

    const interval = window.setInterval(() => {
      setActiveStep((step) => Math.min(step + 1, STEPS.length - 2));
    }, 1800);

    return () => window.clearInterval(interval);
  }, [isProcessing]);

  React.useEffect(() => {
    return () => {
      if (result?.url) {
        URL.revokeObjectURL(result.url);
      }
    };
  }, [result?.url]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!apiKey.trim()) {
      toast({ title: "缺少 API Key", description: "请先填写 Mimo API Key。" });
      return;
    }

    if (!referenceFile || !targetFile) {
      toast({ title: "缺少文件", description: "请上传参考音色和目标文件。" });
      return;
    }

    if (result?.url) {
      URL.revokeObjectURL(result.url);
      setResult(null);
    }

    const formData = new FormData();
    formData.append("reference", referenceFile);
    formData.append("target", targetFile);

    setIsProcessing(true);
    setActiveStep(0);

    try {
      const response = await fetch("/api/process", {
        method: "POST",
        headers: {
          "x-mimo-api-key": apiKey.trim()
        },
        body: formData
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(payload?.error || "处理失败，请检查文件和 API Key。");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const contentDisposition = response.headers.get("Content-Disposition") || "";
      const filename =
        contentDisposition.match(/filename="([^"]+)"/)?.[1] ||
        (blob.type === "video/mp4" ? "voiceclone-output.mp4" : "voiceclone-output.mp3");
      const transcript = decodeURIComponent(
        response.headers.get("X-Transcript") || ""
      );

      setActiveStep(STEPS.length - 1);
      setResult({
        url,
        mimeType: blob.type,
        filename,
        transcript
      });
      toast({ title: "处理完成", description: "可以预览或下载生成结果。" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "处理失败";
      toast({ title: "任务失败", description: message });
    } finally {
      setIsProcessing(false);
    }
  }

  const currentStep = STEPS[activeStep];

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#f7fafb_0%,#eef6f2_100%)]">
      <section className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-8 md:py-10">
        <header className="flex flex-col gap-5 border-b border-border pb-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-3xl">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium text-primary">
              <Mic2 className="h-4 w-4" />
              Mimo Voice Clone WebUI
            </div>
            <h1 className="text-3xl font-semibold tracking-normal text-foreground md:text-5xl">
              AI 音色克隆与音视频配音替换
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
              本地运行的 BYOK WebUI。API Key 只保存在浏览器本地，服务端只在单次请求中通过 Header 接收并调用 Mimo V2.5 ASR 与 VoiceClone TTS。
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-md border bg-white px-3 py-2 text-sm text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" />
            MIT · Docker · ffmpeg
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <form
            onSubmit={handleSubmit}
            className="grid gap-5 rounded-lg border bg-white p-5 shadow-sm"
          >
            <section className="grid gap-3">
              <Label htmlFor="api-key" className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-primary" />
                Mimo API Key
              </Label>
              <Input
                id="api-key"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                type="password"
                autoComplete="off"
                placeholder="mimo_xxx"
              />
              <p className="text-xs leading-5 text-muted-foreground">
                密钥写入 localStorage，不写入环境变量、源码或 Docker 镜像。
              </p>
            </section>

            <div className="grid gap-4 md:grid-cols-2">
              <section className="grid gap-3 rounded-md border bg-background p-4">
                <Label htmlFor="reference" className="flex items-center gap-2">
                  <FileAudio className="h-4 w-4 text-primary" />
                  参考音色
                </Label>
                <Input
                  id="reference"
                  type="file"
                  accept="audio/*"
                  onChange={(event) =>
                    setReferenceFile(event.target.files?.[0] || null)
                  }
                />
                <p className="min-h-10 text-sm leading-5 text-muted-foreground">
                  {formatFileLabel(referenceFile)}
                </p>
              </section>

              <section className="grid gap-3 rounded-md border bg-background p-4">
                <Label htmlFor="target" className="flex items-center gap-2">
                  <FileVideo className="h-4 w-4 text-primary" />
                  目标文件
                </Label>
                <Input
                  id="target"
                  type="file"
                  accept="audio/*,video/mp4"
                  onChange={(event) =>
                    setTargetFile(event.target.files?.[0] || null)
                  }
                />
                <p className="min-h-10 text-sm leading-5 text-muted-foreground">
                  {formatFileLabel(targetFile)}
                </p>
              </section>
            </div>

            <Button type="submit" disabled={isProcessing} className="w-full">
              {isProcessing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {isProcessing ? "处理中" : "提交任务"}
            </Button>
          </form>

          <aside className="grid gap-5 rounded-lg border bg-white p-5 shadow-sm">
            <section className="grid gap-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">任务状态</h2>
                {activeStep === STEPS.length - 1 && result ? (
                  <CheckCircle2 className="h-5 w-5 text-primary" />
                ) : null}
              </div>
              <Progress value={currentStep.progress} />
              <div className="grid gap-2">
                {STEPS.map((step, index) => (
                  <div
                    key={step.label}
                    className={`flex items-center gap-2 text-sm ${
                      index <= activeStep
                        ? "text-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        index <= activeStep ? "bg-primary" : "bg-border"
                      }`}
                    />
                    {step.label}
                  </div>
                ))}
              </div>
            </section>

            {result ? (
              <section className="grid gap-3 border-t pt-5">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <PlayCircle className="h-4 w-4 text-primary" />
                  结果预览
                </h2>
                {result.mimeType === "video/mp4" ? (
                  <video
                    src={result.url}
                    controls
                    className="aspect-video w-full rounded-md border bg-black"
                  />
                ) : (
                  <audio src={result.url} controls className="w-full" />
                )}
                {result.transcript ? (
                  <p className="rounded-md bg-muted p-3 text-sm leading-6 text-muted-foreground">
                    {result.transcript}
                  </p>
                ) : null}
                <Button asChild variant="secondary">
                  <a href={result.url} download={result.filename}>
                    <Download className="h-4 w-4" />
                    下载结果
                  </a>
                </Button>
              </section>
            ) : (
              <section className="grid min-h-48 place-items-center rounded-md border border-dashed bg-background p-6 text-center text-sm text-muted-foreground">
                处理完成后将在这里显示音频或视频预览。
              </section>
            )}
          </aside>
        </div>
      </section>
    </main>
  );
}
