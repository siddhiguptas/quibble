import { z } from "zod";
import type {
  LLMCallMetadata,
  LLMProvider,
  LLMRouterMetrics,
  TokenUsage,
} from "@quibble/shared";
import { getConnectorConfig, type QuibbleConfig } from "../config/quibble.config.js";
import { GatewayClient, GatewayError } from "../gateway/GatewayClient.js";

const ChatCompletionResponseSchema = z.object({
  id: z.string().optional(),
  model: z.string().optional(),
  choices: z
    .array(
      z.object({
        index: z.number().int().nonnegative().optional(),
        message: z.object({
          role: z.string().optional(),
          content: z.string().nullable().optional(),
        }),
      }),
    )
    .min(1),
  usage: z
    .object({
      prompt_tokens: z.number().int().nonnegative().optional(),
      completion_tokens: z.number().int().nonnegative().optional(),
      total_tokens: z.number().int().nonnegative().optional(),
    })
    .optional(),
});

export interface StructuredLLMRequest<TOutput> {
  readonly systemPrompt: string;
  readonly userPrompt: string;
  readonly schema: z.ZodType<TOutput>;
  readonly schemaName: string;
  readonly preferGroqModel?: "primary" | "fallback";
  readonly temperature?: number;
  readonly maxTokens?: number;
  readonly timeoutMs?: number;
}

export interface StructuredLLMResult<TOutput> {
  readonly data: TOutput;
  readonly metadata: LLMCallMetadata;
  readonly rawText: string;
}

export interface LLMRouteFailure {
  readonly provider: LLMProvider;
  readonly model: string;
  readonly reason: string;
  readonly gatewayCode: string | null;
  readonly status: number | null;
}

export class LLMRouterError extends Error {
  readonly failures: readonly LLMRouteFailure[];

  constructor(message: string, failures: readonly LLMRouteFailure[]) {
    super(message);
    this.name = "LLMRouterError";
    this.failures = failures;
  }
}

interface RouteTarget {
  readonly provider: LLMProvider;
  readonly models: readonly string[];
  readonly path: string;
  readonly timeoutMs: number;
  readonly useJsonResponseFormat: boolean;
  readonly openRouterReasoningLow?: boolean;
}

function buildSchemaPromptBlock(schema: z.ZodType<unknown>, schemaName: string): string {
  try {
    const jsonSchema = z.toJSONSchema(schema);
    return `Respond with ONLY a valid JSON object matching schema "${schemaName}":\n${JSON.stringify(jsonSchema)}`;
  } catch {
    return `Respond with ONLY a valid JSON object conforming strictly to schema "${schemaName}".`;
  }
}

function extractJsonPayload(rawContent: string): unknown {
  const trimmed = rawContent.trim();
  const fencedMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const candidate = fencedMatch?.[1]?.trim() ?? trimmed;

  try {
    return JSON.parse(candidate) as unknown;
  } catch {
    const firstBrace = candidate.indexOf("{");
    const lastBrace = candidate.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as unknown;
    }
    throw new Error("Model response did not contain a valid JSON object");
  }
}

function normalizeUsage(
  usage?: z.infer<typeof ChatCompletionResponseSchema>["usage"],
): TokenUsage {
  const promptTokens = usage?.prompt_tokens ?? 0;
  const completionTokens = usage?.completion_tokens ?? 0;
  const totalTokens = usage?.total_tokens ?? promptTokens + completionTokens;
  return {
    promptTokens,
    completionTokens,
    totalTokens,
  };
}

export class LLMRouter {
  private readonly config: Readonly<QuibbleConfig>;
  private readonly gateway: GatewayClient;
  private totalFailovers = 0;
  private readonly totals: Record<
    LLMProvider,
    {
      calls: number;
      failures: number;
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
    }
  > = {
    groq: {
      calls: 0,
      failures: 0,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
    },
    ollama: {
      calls: 0,
      failures: 0,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
    },
    openrouter: {
      calls: 0,
      failures: 0,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
    },
  };

  constructor(config: Readonly<QuibbleConfig>, gateway: GatewayClient) {
    this.config = config;
    this.gateway = gateway;
  }

  getMetrics(): LLMRouterMetrics {
    return {
      totalFailovers: this.totalFailovers,
      byProvider: {
        groq: {
          calls: this.totals.groq.calls,
          failures: this.totals.groq.failures,
          usage: {
            promptTokens: this.totals.groq.promptTokens,
            completionTokens: this.totals.groq.completionTokens,
            totalTokens: this.totals.groq.totalTokens,
          },
        },
        ollama: {
          calls: this.totals.ollama.calls,
          failures: this.totals.ollama.failures,
          usage: {
            promptTokens: this.totals.ollama.promptTokens,
            completionTokens: this.totals.ollama.completionTokens,
            totalTokens: this.totals.ollama.totalTokens,
          },
        },
        openrouter: {
          calls: this.totals.openrouter.calls,
          failures: this.totals.openrouter.failures,
          usage: {
            promptTokens: this.totals.openrouter.promptTokens,
            completionTokens: this.totals.openrouter.completionTokens,
            totalTokens: this.totals.openrouter.totalTokens,
          },
        },
      },
    };
  }

  async generateStructured<TOutput>(
    request: StructuredLLMRequest<TOutput>,
  ): Promise<StructuredLLMResult<TOutput>> {
    const groqCfg = getConnectorConfig(this.config, "groq");
    const ollamaCfg = getConnectorConfig(this.config, "ollama");
    const openrouterCfg = getConnectorConfig(this.config, "openrouter");
    const groqModel =
      request.preferGroqModel === "fallback" ? groqCfg.fallbackModel : groqCfg.primaryModel;

    const alternateGroqModel =
      groqModel === groqCfg.primaryModel ? groqCfg.fallbackModel : groqCfg.primaryModel;
    const groqModels =
      alternateGroqModel && alternateGroqModel !== groqModel
        ? [groqModel, alternateGroqModel]
        : [groqModel];

    // 3-tier failover: Groq (primary -> fallback model) -> Ollama -> OpenRouter (2x free route attempts)
    const routes: RouteTarget[] = [];
    if (groqCfg.enabled) {
      routes.push({
        provider: "groq",
        models: groqModels,
        path: groqCfg.chatPath,
        timeoutMs: request.timeoutMs ?? groqCfg.timeoutMs,
        useJsonResponseFormat: true,
      });
    }
    if (ollamaCfg.enabled) {
      routes.push({
        provider: "ollama",
        models: [ollamaCfg.model],
        path: ollamaCfg.chatPath,
        timeoutMs: request.timeoutMs ?? ollamaCfg.timeoutMs,
        useJsonResponseFormat: false,
      });
    }
    if (openrouterCfg.enabled) {
      routes.push({
        provider: "openrouter",
        // Repeat model once so openrouter/free can rotate to a fresh backend if the first returns empty reasoning output
        models: [openrouterCfg.model, openrouterCfg.model],
        path: openrouterCfg.chatPath,
        timeoutMs: request.timeoutMs ?? openrouterCfg.timeoutMs,
        useJsonResponseFormat: false,
        openRouterReasoningLow: true,
      });
    }

    if (routes.length === 0) {
      throw new LLMRouterError("No LLM connectors are enabled in quibble.config.json", []);
    }

    const schemaInstruction = buildSchemaPromptBlock(request.schema, request.schemaName);
    const failures: LLMRouteFailure[] = [];

    for (let index = 0; index < routes.length; index++) {
      const route = routes[index];
      if (!route) {
        continue;
      }

      const failoversUsed = index;
      if (index > 0) {
        this.totalFailovers += 1;
      }

      let lastRouteErr: unknown = null;
      let lastTriedModel = route.models[0] ?? "";

      for (let mIdx = 0; mIdx < route.models.length; mIdx++) {
        const modelName = route.models[mIdx];
        if (!modelName) {
          continue;
        }
        lastTriedModel = modelName;

        try {
          this.totals[route.provider].calls += 1;
          // Reasoning models consume completion tokens before content; give OpenRouter extra headroom
          const minTokens = route.provider === "openrouter" ? 1800 : 800;
          const maxTokens = Math.max(minTokens, request.maxTokens ?? 900);
          const body: Record<string, unknown> = {
            model: modelName,
            temperature: request.temperature ?? 0.7,
            max_tokens: maxTokens,
            messages: [
              {
                role: "system",
                content: `${request.systemPrompt}\n\n${schemaInstruction}`,
              },
              {
                role: "user",
                content: request.userPrompt,
              },
            ],
          };
          if (route.useJsonResponseFormat) {
            body.response_format = { type: "json_object" };
          }
          if (route.provider === "groq" && modelName.includes("gpt-oss")) {
            body.reasoning_effort = "low";
          }
          if (route.openRouterReasoningLow) {
            body.reasoning = { effort: "low" };
          }

          const response = await this.gateway.request({
            connector: route.provider,
            path: route.path,
            method: "POST",
            timeoutMs: route.timeoutMs,
            maxRetries: 1,
            responseSchema: ChatCompletionResponseSchema,
            body,
          });

          const firstChoice = response.data.choices[0];
          const rawText = firstChoice?.message.content ?? "";
          if (!rawText.trim()) {
            throw new Error(`Empty completion content returned by ${route.provider}`);
          }

          const parsedJson = extractJsonPayload(rawText);
          const validated = request.schema.safeParse(parsedJson);
          if (!validated.success) {
            const issues = validated.error.issues
              .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
              .join("; ");
            throw new Error(`Structured output Zod validation failed: ${issues}`);
          }

          const usage = normalizeUsage(response.data.usage);
          this.totals[route.provider].promptTokens += usage.promptTokens;
          this.totals[route.provider].completionTokens += usage.completionTokens;
          this.totals[route.provider].totalTokens += usage.totalTokens;

          return {
            data: validated.data,
            rawText,
            metadata: {
              provider: route.provider,
              model: response.data.model ?? modelName,
              attemptCount: index + 1,
              failoversUsed,
              latencyMs: response.latencyMs,
              usage,
            },
          };
        } catch (err) {
          lastRouteErr = err;
          // Only retry another model within the same provider on retryable model/rate/output failures
          const shouldRetryWithinProvider =
            mIdx + 1 < route.models.length &&
            (!(err instanceof GatewayError) ||
              err.retryable ||
              err.status === 429 ||
              err.status === 404);
          if (!shouldRetryWithinProvider) {
            break;
          }
        }
      }

      if (lastRouteErr) {
        this.totals[route.provider].failures += 1;
        if (lastRouteErr instanceof GatewayError) {
          failures.push({
            provider: route.provider,
            model: lastTriedModel,
            reason: lastRouteErr.message,
            gatewayCode: lastRouteErr.code,
            status: lastRouteErr.status,
          });
          continue;
        }

        failures.push({
          provider: route.provider,
          model: lastTriedModel,
          reason: lastRouteErr instanceof Error ? lastRouteErr.message : String(lastRouteErr),
          gatewayCode: null,
          status: null,
        });
      }
    }

    const summary = failures.map((f) => `${f.provider}(${f.model}): ${f.reason}`).join(" | ");
    throw new LLMRouterError(`All LLM routes failed: ${summary}`, failures);
  }
}
