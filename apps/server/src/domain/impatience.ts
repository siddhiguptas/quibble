import { z } from "zod";

export const ImpatienceClassificationSchema = z.object({
  impatient: z.boolean(),
  confidence: z.number().min(0).max(1),
  offenseSummary: z.string().min(1),
});
export type ImpatienceClassification = z.infer<typeof ImpatienceClassificationSchema>;

export interface HeuristicImpatienceResult {
  readonly detected: boolean;
  readonly confidence: number;
  readonly matchedTriggers: readonly string[];
  readonly offenseSummary: string | null;
}

const IMPATIENCE_PATTERNS: ReadonlyArray<{ readonly label: string; readonly regex: RegExp }> = [
  { label: "hurry_up", regex: /\bhurry(\s+up)?\b/i },
  { label: "just_answer", regex: /\bjust\s+(answer|tell\s+me|give\s+me|do\s+it|output)\b/i },
  { label: "skip_debate", regex: /\bskip(\s+the)?\s*(debate|committee|discussion|meeting|fluff)\b/i },
  { label: "too_slow", regex: /\b(too\s+slow|taking\s+forever|stop\s+wasting|waste\s+of\s+time)\b/i },
  { label: "urgency_demand", regex: /\b(asap|right\s+now|immediately|make\s+it\s+(quick|fast)|be\s+(brief|quick))\b/i },
  { label: "tldr", regex: /\btl;?dr\b/i },
  { label: "no_overthinking", regex: /\b(stop\s+overthinking|get\s+to\s+the\s+point|answer\s+already|no\s+fluff)\b/i },
  { label: "rude_dismissal", regex: /\b(shut\s+up|speed\s+up|faster\s+please)\b/i },
];

export function detectImpatienceHeuristic(prompt: string): HeuristicImpatienceResult {
  const matchedTriggers: string[] = [];
  for (const rule of IMPATIENCE_PATTERNS) {
    if (rule.regex.test(prompt)) {
      matchedTriggers.push(rule.label);
    }
  }

  if (matchedTriggers.length === 0) {
    return {
      detected: false,
      confidence: 0,
      matchedTriggers: [],
      offenseSummary: null,
    };
  }

  const confidence = Math.min(0.99, 0.78 + matchedTriggers.length * 0.08);
  return {
    detected: true,
    confidence,
    matchedTriggers,
    offenseSummary: `Petitioner exhibited unseemly haste (${matchedTriggers.join(", ")}) before quorum could be established.`,
  };
}

export function combineImpatienceSignals(
  heuristic: HeuristicImpatienceResult,
  llmResult: ImpatienceClassification | null,
): { readonly detected: boolean; readonly offenseReason: string | null } {
  if (heuristic.detected) {
    return {
      detected: true,
      offenseReason: llmResult?.impatient ? llmResult.offenseSummary : heuristic.offenseSummary,
    };
  }

  if (llmResult && llmResult.impatient && llmResult.confidence >= 0.65) {
    return {
      detected: true,
      offenseReason: llmResult.offenseSummary,
    };
  }

  return {
    detected: false,
    offenseReason: null,
  };
}
