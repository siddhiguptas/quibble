import type { AbsurdityMetrics } from "@quibble/shared";

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) {
    return 0;
  }
  return trimmed.split(/\s+/).length;
}

export function calculateAbsurdityMetrics(input: {
  readonly prompt: string;
  readonly debateTurns: number;
  readonly totalDebateWords: number;
  readonly linuxVerificationLines: number;
  readonly hopsVerified: number;
  readonly totalLatencyMs: number;
  readonly timeWastedMs: number;
  readonly tokensBurned: number;
  readonly derailCount: number;
}): AbsurdityMetrics {
  const promptWordCount = Math.max(1, countWords(input.prompt));
  const overthinkingMultiplier = Number(
    (
      (input.totalDebateWords + input.linuxVerificationLines * 4 + input.hopsVerified * 25) /
      promptWordCount
    ).toFixed(2),
  );

  return {
    promptWordCount,
    debateTurns: input.debateTurns,
    totalDebateWords: input.totalDebateWords,
    linuxVerificationLines: input.linuxVerificationLines,
    hopsVerified: input.hopsVerified,
    totalLatencyMs: Math.round(input.totalLatencyMs),
    timeWastedMs: Math.round(input.timeWastedMs),
    tokensBurned: input.tokensBurned,
    derailCount: input.derailCount,
    overthinkingMultiplier,
  };
}
