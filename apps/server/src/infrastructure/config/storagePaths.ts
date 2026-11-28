import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { QuibbleConfig } from "./quibble.config.js";

export interface ResolvedStoragePaths {
  readonly stateDbPath: string;
  readonly vaultDir: string;
  readonly memosDir: string;
  readonly artifactsDir: string;
}

function isWritableDirectory(dirPath: string): boolean {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    fs.accessSync(dirPath, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

export function resolveWritableDir(
  preferredDir: string,
  fallbackSubdir: string,
): string {
  const envOverride = process.env.QUIBBLE_DATA_DIR?.trim();
  if (envOverride) {
    const overridden = path.join(envOverride, fallbackSubdir);
    if (isWritableDirectory(overridden)) {
      return overridden;
    }
  }

  if (isWritableDirectory(preferredDir)) {
    return preferredDir;
  }

  const localWorkspaceFallback = path.resolve(process.cwd(), ".quibble", fallbackSubdir);
  if (isWritableDirectory(localWorkspaceFallback)) {
    return localWorkspaceFallback;
  }

  const tmpFallback = path.join(os.tmpdir(), "quibble", fallbackSubdir);
  fs.mkdirSync(tmpFallback, { recursive: true });
  return tmpFallback;
}

export function resolveStoragePaths(
  config: Readonly<QuibbleConfig>,
): ResolvedStoragePaths {
  const preferredDbDir = path.dirname(config.app.stateDbPath);
  const dbFilename = path.basename(config.app.stateDbPath);
  const resolvedDbDir = resolveWritableDir(preferredDbDir, "db");

  return {
    stateDbPath: path.join(resolvedDbDir, dbFilename),
    vaultDir: resolveWritableDir(config.app.vaultDir, "vault"),
    memosDir: resolveWritableDir(config.app.memosDir, "memos"),
    artifactsDir: resolveWritableDir(config.app.artifactsDir, "artifacts"),
  };
}
