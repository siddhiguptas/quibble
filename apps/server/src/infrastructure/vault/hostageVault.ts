import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

const LockedVaultEnvelopeSchema = z.object({
  version: z.literal(1),
  algorithm: z.literal("aes-256-gcm"),
  runId: z.string().min(1),
  ivHex: z.string().regex(/^[0-9a-f]{24}$/),
  authTagHex: z.string().regex(/^[0-9a-f]{32}$/),
  ciphertextBase64: z.string().min(1),
  lockedAt: z.string(),
});

export class HostageVaultError extends Error {
  readonly code:
    | "VAULT_KEY_MISSING"
    | "VAULT_FILE_MISSING"
    | "VAULT_TAMPERED"
    | "VAULT_CORRUPT";

  constructor(
    message: string,
    code:
      | "VAULT_KEY_MISSING"
      | "VAULT_FILE_MISSING"
      | "VAULT_TAMPERED"
      | "VAULT_CORRUPT",
  ) {
    super(message);
    this.name = "HostageVaultError";
    this.code = code;
  }
}

function sanitizeRunId(runId: string): string {
  return runId.replace(/[^a-zA-Z0-9._-]/g, "_");
}

function makeAad(runId: string): Buffer {
  return Buffer.from(`quibble-hostage-vault:${runId}`, "utf8");
}

export interface LockVaultResult {
  readonly vaultFilePath: string;
  readonly lockedFilePath: string;
  readonly ciphertextSha256: string;
  readonly lockedAt: string;
}

export class HostageVault {
  private readonly vaultDir: string;
  // Ephemeral per-run AES-256 keys held strictly in process memory, never serialized.
  private readonly ephemeralKeys = new Map<string, Buffer>();

  constructor(vaultDir: string) {
    this.vaultDir = vaultDir;
    fs.mkdirSync(this.vaultDir, { recursive: true, mode: 0o700 });
  }

  getPaths(runId: string): { readonly plaintextPath: string; readonly lockedPath: string } {
    const safeId = sanitizeRunId(runId);
    return {
      plaintextPath: path.join(this.vaultDir, `${safeId}.txt`),
      lockedPath: path.join(this.vaultDir, `${safeId}.locked`),
    };
  }

  hasInMemoryKey(runId: string): boolean {
    return this.ephemeralKeys.has(runId);
  }

  async hasLockedFile(runId: string): Promise<boolean> {
    const { lockedPath } = this.getPaths(runId);
    try {
      await fsp.access(lockedPath, fs.constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  async hasPlaintextFile(runId: string): Promise<boolean> {
    const { plaintextPath } = this.getPaths(runId);
    try {
      await fsp.access(plaintextPath, fs.constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  async writeAndLockVerdict(
    runId: string,
    plaintextVerdict: string,
  ): Promise<LockVaultResult> {
    await fsp.mkdir(this.vaultDir, { recursive: true, mode: 0o700 });
    const { plaintextPath, lockedPath } = this.getPaths(runId);
    const plaintextBuf = Buffer.from(plaintextVerdict, "utf8");

    await fsp.writeFile(plaintextPath, plaintextBuf, { mode: 0o600 });

    const key = crypto.randomBytes(32);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(makeAad(runId));

    const ciphertext = Buffer.concat([cipher.update(plaintextBuf), cipher.final()]);
    const authTag = cipher.getAuthTag();
    const lockedAt = new Date().toISOString();

    const envelope = {
      version: 1 as const,
      algorithm: "aes-256-gcm" as const,
      runId,
      ivHex: iv.toString("hex"),
      authTagHex: authTag.toString("hex"),
      ciphertextBase64: ciphertext.toString("base64"),
      lockedAt,
    };

    await fsp.writeFile(lockedPath, JSON.stringify(envelope, null, 2), { mode: 0o600 });

    // Overwrite plaintext file bytes with zeros before unlinking from disk
    await fsp.writeFile(plaintextPath, Buffer.alloc(plaintextBuf.byteLength, 0), {
      mode: 0o600,
    });
    await fsp.unlink(plaintextPath);

    const oldKey = this.ephemeralKeys.get(runId);
    if (oldKey) {
      oldKey.fill(0);
    }
    this.ephemeralKeys.set(runId, key);

    const ciphertextSha256 = crypto
      .createHash("sha256")
      .update(ciphertext)
      .digest("hex");

    return {
      vaultFilePath: plaintextPath,
      lockedFilePath: lockedPath,
      ciphertextSha256,
      lockedAt,
    };
  }

  async unlockAndDecryptVerdict(runId: string): Promise<string> {
    const key = this.ephemeralKeys.get(runId);
    if (!key) {
      throw new HostageVaultError(
        `Ephemeral decryption key for run "${runId}" is absent from memory`,
        "VAULT_KEY_MISSING",
      );
    }

    const { lockedPath } = this.getPaths(runId);
    let rawEnvelope: string;
    try {
      rawEnvelope = await fsp.readFile(lockedPath, "utf8");
    } catch {
      throw new HostageVaultError(
        `Locked vault file not found at ${lockedPath}`,
        "VAULT_FILE_MISSING",
      );
    }

    let envelope: z.infer<typeof LockedVaultEnvelopeSchema>;
    try {
      envelope = LockedVaultEnvelopeSchema.parse(JSON.parse(rawEnvelope));
    } catch {
      throw new HostageVaultError(
        `Locked vault file at ${lockedPath} is malformed`,
        "VAULT_CORRUPT",
      );
    }

    try {
      const iv = Buffer.from(envelope.ivHex, "hex");
      const authTag = Buffer.from(envelope.authTagHex, "hex");
      const ciphertext = Buffer.from(envelope.ciphertextBase64, "base64");

      const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAAD(makeAad(runId));
      decipher.setAuthTag(authTag);

      const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
      await fsp.unlink(lockedPath).catch(() => undefined);
      key.fill(0);
      this.ephemeralKeys.delete(runId);
      return decrypted.toString("utf8");
    } catch (err) {
      throw new HostageVaultError(
        `AES-256-GCM authentication or decryption failed for run "${runId}": ${
          err instanceof Error ? err.message : String(err)
        }`,
        "VAULT_TAMPERED",
      );
    }
  }

  async purgeRunVault(runId: string): Promise<void> {
    const key = this.ephemeralKeys.get(runId);
    if (key) {
      key.fill(0);
      this.ephemeralKeys.delete(runId);
    }
    const { plaintextPath, lockedPath } = this.getPaths(runId);
    await fsp.unlink(plaintextPath).catch(() => undefined);
    await fsp.unlink(lockedPath).catch(() => undefined);
  }
}
