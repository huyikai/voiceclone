import { readFile, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";

export function safeExtension(file: File, fallback: string) {
  const extension = extname(file.name).toLowerCase();
  return extension && extension.length <= 8 ? extension : fallback;
}

export async function writeUploadedFile(file: File, path: string) {
  const arrayBuffer = await file.arrayBuffer();
  await writeFile(path, Buffer.from(arrayBuffer));
}

export async function saveUploadedFile(
  file: File,
  dir: string,
  baseName: string,
  fallbackExtension: string
) {
  const path = join(dir, `${baseName}${safeExtension(file, fallbackExtension)}`);
  await writeUploadedFile(file, path);
  return path;
}

export async function readFileBuffer(path: string) {
  return readFile(path);
}
