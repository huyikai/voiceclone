# Mimo Voice Clone WebUI

MIT 开源的 AI 音色克隆与音视频配音替换 WebUI。项目使用 Next.js App Router、TypeScript、Tailwind CSS、shadcn/ui 风格组件、Lucide 图标、`fluent-ffmpeg` 和 Docker。

## 功能

- BYOK：Mimo API Key 只保存在浏览器 `localStorage`，请求时通过 `x-mimo-api-key` Header 传给服务端。
- 上传参考音色音频和目标文件，目标文件支持音频或 MP4 视频。
- 服务端使用 ffmpeg 抽取/标准化音轨，调用 Mimo `mimo-v2.5-asr` 识别文本，再调用 `mimo-v2.5-tts-voiceclone` 合成克隆音色。
- 目标为 MP4 时，服务端将新音频合并回原视频。
- 所有临时文件都在服务端 `finally` 清理，避免 Docker 磁盘持续增长。
- 完成后可在浏览器预览并下载生成的音频或视频。

## 快速开始

```bash
docker-compose up --build
```

打开 [http://localhost:3000](http://localhost:3000)。

## 本地开发

```bash
npm install
npm run dev
```

常用检查：

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
```

## 安全说明

不要把 Mimo API Key 写入源码、`.env`、Dockerfile 或 `docker-compose.yml`。本项目的服务端 API 路由只从客户端请求 Header `x-mimo-api-key` 读取密钥，并只在本次请求生命周期内使用。

## API 参考

项目按 Mimo V2.5 文档调用：

- ASR：`mimo-v2.5-asr`
- 音色克隆 TTS：`mimo-v2.5-tts-voiceclone`
- Endpoint：`https://api.xiaomimimo.com/v1/chat/completions`
- 鉴权 Header：`api-key`

## License

MIT
