import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, expect, it } from "vitest";
import { withTempWorkspace } from "@/lib/processing/temp-files";

describe("temporary workspace cleanup", () => {
  it("removes all temporary files after successful work", async () => {
    let createdDir = "";

    await withTempWorkspace(async (workspace) => {
      createdDir = workspace.dir;
      await writeFile(join(workspace.dir, "scratch.txt"), "data");
      expect(existsSync(createdDir)).toBe(true);
    });

    expect(existsSync(createdDir)).toBe(false);
  });

  it("removes all temporary files after failed work", async () => {
    let createdDir = "";

    await expect(
      withTempWorkspace(async (workspace) => {
        createdDir = workspace.dir;
        await writeFile(join(workspace.dir, "scratch.txt"), "data");
        throw new Error("pipeline failed");
      })
    ).rejects.toThrow("pipeline failed");

    expect(existsSync(createdDir)).toBe(false);
  });

  it("does not clean unrelated temporary directories", async () => {
    const unrelatedDir = await mkdtemp(join(tmpdir(), "voiceclone-unrelated-"));

    await withTempWorkspace(async () => undefined);

    expect(existsSync(unrelatedDir)).toBe(true);
    await rm(unrelatedDir, { recursive: true, force: true });
  });
});
