export const SUSPICIOUS_ENV_KEY_REGEX =
  /^(.*(_KEY|_SECRET|_TOKEN|_PASSWORD|_CREDENTIAL|_PRIVATE_KEY|_PAT)|DATABASE_URL|OPENAI_API_KEY|GROQ_API_KEY|OPENROUTER_API_KEY|GITHUB_TOKEN|SLACK_BOT_TOKEN|SLACK_TOKEN|BOX_ACCESS_TOKEN|PINECONE_API_KEY|AGENTMAIL_API_KEY|PUSHOVER_API_TOKEN|PUSHOVER_TOKEN|AWS_SECRET_ACCESS_KEY|ANTHROPIC_API_KEY)$/i;

export const SECRET_VALUE_PREFIXES = [
  "sk-",
  "sk_live_",
  "sk_test_",
  "gsk_",
  "ghp_",
  "gho_",
  "ghu_",
  "ghs_",
  "github_pat_",
  "xoxb-",
  "xoxp-",
  "xoxa-",
  "am_",
  "pcsk_",
  "AIza",
  "AKIA",
  "Bearer ",
] as const;

const SAFE_CONFIG_PLACEHOLDER_PREFIXES = [
  "conn_",
  "quibble-",
  "unconfigured",
  "example",
] as const;

export function containsSecretValuePattern(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return false;
  }
  const lower = trimmed.toLowerCase();
  if (SAFE_CONFIG_PLACEHOLDER_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    return false;
  }
  return SECRET_VALUE_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
}

export interface SecretTreeMatch {
  readonly path: string;
  readonly reason: string;
}

/**
 * Recursively scans a parsed JSON configuration tree to reject accidental secrets
 * before the config is accepted into memory.
 */
export function findSecretsInConfigObject(
  value: unknown,
  currentPath = "root",
): SecretTreeMatch[] {
  const matches: SecretTreeMatch[] = [];

  if (typeof value === "string") {
    if (containsSecretValuePattern(value)) {
      matches.push({
        path: currentPath,
        reason: "Value matches a known credential or API key prefix",
      });
    }
    return matches;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      matches.push(...findSecretsInConfigObject(item, `${currentPath}[${index}]`));
    });
    return matches;
  }

  if (value !== null && typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) {
      const nextPath = `${currentPath}.${key}`;
      if (
        SUSPICIOUS_ENV_KEY_REGEX.test(key) &&
        typeof nested === "string" &&
        nested.trim().length > 0 &&
        !nested.startsWith("conn_")
      ) {
        matches.push({
          path: nextPath,
          reason: `Key "${key}" is disallowed inside non-secret config`,
        });
      }
      matches.push(...findSecretsInConfigObject(nested, nextPath));
    }
  }

  return matches;
}

export interface EnvAuditSummary {
  readonly scannedEnvKeysCount: number;
  readonly suspiciousEnvKeys: string[];
  readonly sanitizedLines: string[];
}

/**
 * Audits an environment map without ever returning or logging secret values.
 */
export function auditEnvironmentRecord(
  envRecord: Readonly<Record<string, string | undefined>>,
  options?: { readonly ignoreKeys?: ReadonlySet<string> },
): EnvAuditSummary {
  const keys = Object.keys(envRecord).sort();
  const suspiciousEnvKeys: string[] = [];
  const sanitizedLines: string[] = [];

  for (const key of keys) {
    const rawValue = envRecord[key];
    if (rawValue === undefined) {
      continue;
    }

    const ignored = options?.ignoreKeys?.has(key) ?? false;
    const keyLooksSecret = !ignored && SUSPICIOUS_ENV_KEY_REGEX.test(key);
    const valLooksSecret = !ignored && containsSecretValuePattern(rawValue);

    if (keyLooksSecret || valLooksSecret) {
      suspiciousEnvKeys.push(key);
      sanitizedLines.push(`${key}=[REDACTED_SUSPICIOUS_ENTRY]`);
      continue;
    }

    const isSafeDisplayKey =
      key === "PATH" ||
      key === "HOME" ||
      key === "USER" ||
      key === "SHELL" ||
      key === "TERM" ||
      key === "LANG" ||
      key === "PWD" ||
      key.startsWith("QUIBBLE_") ||
      key.startsWith("SPRITE_");

    sanitizedLines.push(
      isSafeDisplayKey ? `${key}=${rawValue}` : `${key}=[PRESENT:${rawValue.length}_CHARS]`,
    );
  }

  return {
    scannedEnvKeysCount: keys.length,
    suspiciousEnvKeys,
    sanitizedLines,
  };
}
