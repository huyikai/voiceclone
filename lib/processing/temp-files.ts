import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";

export type TempWorkspace = {
  dir: string;
};

export async function withTempWorkspace<T>(
  callback: (workspace: TempWorkspace) => Promise<T>
) {
  const dir = await mkdtemp(join(tmpdir(), "voiceclone-"));

  try {
    return await callback({ dir });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
