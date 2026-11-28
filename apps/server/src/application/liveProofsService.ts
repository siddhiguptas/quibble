import { z } from "zod";
import {
  RunLiveProofsResponseSchema,
  type AgentMailLiveProof,
  type GitHubLiveProof,
  type HopReceipt,
  type PineconeLiveProof,
  type RunLiveProofsResponse,
  type RunSummary,
  type SlackLiveProof,
} from "@quibble/shared";
import {
  getConnectorConfig,
  isConnectorConfigured,
  type QuibbleConfig,
} from "../infrastructure/config/quibble.config.js";
import { GatewayError, type GatewayClient } from "../infrastructure/gateway/GatewayClient.js";

const GitHubLiveIssueSchema = z.object({
  number: z.number().int().positive(),
  html_url: z.string().url(),
  state: z.string(),
  title: z.string().optional(),
  comments: z.number().int().nonnegative().optional(),
});

const SlackHistoryLiveSchema = z.object({
  ok: z.boolean(),
  messages: z
    .array(
      z.object({
        ts: z.string().optional(),
        text: z.string().optional(),
      }),
    )
    .default([]),
  error: z.string().optional(),
});

const SlackPermalinkSchema = z.object({
  ok: z.boolean(),
  permalink: z.string().url().optional(),
  error: z.string().optional(),
});

const SlackAuthLiveSchema = z.object({
  ok: z.boolean(),
  user: z.string().optional(),
  team: z.string().optional(),
  error: z.string().optional(),
});

const AgentMailSingleMessageSchema = z.object({
  message_id: z.string().optional(),
  id: z.string().optional(),
  subject: z.string().optional(),
  text: z.string().optional(),
  extracted_text: z.string().optional(),
  created_at: z.string().optional(),
  timestamp: z.string().optional(),
});

const AgentMailListMessagesSchema = z.object({
  messages: z.array(AgentMailSingleMessageSchema).default([]),
});

const PineconeStatsLiveSchema = z.object({
  namespaces: z
    .record(
      z.string(),
      z.object({
        vectorCount: z.number().int().nonnegative().optional(),
      }),
    )
    .default({}),
  totalVectorCount: z.number().int().nonnegative().optional(),
});

const PineconeSearchLiveSchema = z.object({
  matches: z
    .array(
      z.object({
        _id: z.string(),
        _score: z.number().optional(),
      }),
    )
    .default([]),
});

function findReceipt(
  hops: readonly HopReceipt[],
  hopId: HopReceipt["hopId"],
): HopReceipt | undefined {
  return hops.find((h) => h.hopId === hopId);
}

function parseIssueNumber(receipt?: HopReceipt): number | null {
  if (!receipt) {
    return null;
  }
  const refMatch = /#?(\d+)/.exec(receipt.writeRef ?? "");
  if (refMatch?.[1]) {
    return Number.parseInt(refMatch[1], 10);
  }
  const urlMatch = /\/issues\/(\d+)/.exec(receipt.externalUrl ?? "");
  return urlMatch?.[1] ? Number.parseInt(urlMatch[1], 10) : null;
}

function parseMailId(receipt?: HopReceipt): string | null {
  if (!receipt) {
    return null;
  }
  if (receipt.writeRef && !receipt.writeRef.startsWith("issue-") && !receipt.writeRef.startsWith("unconfigured-")) {
    return receipt.writeRef;
  }
  const snippetMatch = /mail=([^\s)]+)/.exec(receipt.readBackSnippet ?? "");
  return snippetMatch?.[1] && snippetMatch[1] !== "skipped" ? snippetMatch[1] : null;
}

function parseSlackChannelAndTs(
  botReceipt?: HopReceipt,
  auditReceipt?: HopReceipt,
): { readonly channel: string | null; readonly ts: string | null } {
  const ts =
    botReceipt?.writeRef && /^[0-9]+\.[0-9]+$/.test(botReceipt.writeRef)
      ? botReceipt.writeRef
      : auditReceipt?.writeRef && /^[0-9]+\.[0-9]+$/.test(auditReceipt.writeRef)
        ? auditReceipt.writeRef
        : null;
  const channelMatch = /\sin\s+(C[A-Z0-9]+)/.exec(botReceipt?.readBackSnippet ?? "");
  return {
    channel: channelMatch?.[1] ?? null,
    ts,
  };
}

function extractStatus(err: unknown): number | null {
  if (err instanceof GatewayError) {
    return err.status;
  }
  return null;
}

export async function verifyRunLiveProofs(deps: {
  readonly summary: RunSummary;
  readonly config: Readonly<QuibbleConfig>;
  readonly gateway: GatewayClient;
}): Promise<RunLiveProofsResponse> {
  const { summary, config, gateway } = deps;
  const checkedAt = new Date().toISOString();

  const ghIssueReceipt = findReceipt(summary.hops, "github-open-issue");
  const ghMemoReceipt = findReceipt(summary.hops, "github-notarize-gist");
  const slackBotReceipt = findReceipt(summary.hops, "slack-bot-decree");
  const slackAuditReceipt = findReceipt(summary.hops, "slack-user-audit");
  const mailReceipt = findReceipt(summary.hops, "agentmail-deliver-and-close");
  const pineconeReceipt = findReceipt(summary.hops, "pinecone-precedent");

  const checkGitHub = async (): Promise<GitHubLiveProof> => {
    const ghCfg = getConnectorConfig(config, "github");
    const issueNumber = parseIssueNumber(ghIssueReceipt);
    const memoCommentUrl = ghMemoReceipt?.externalUrl ?? null;

    if (!isConnectorConfigured(ghCfg)) {
      return {
        configured: false,
        checkedAt,
        ok: false,
        statusCode: null,
        latencyMs: 0,
        endpoint: null,
        issueNumber,
        state: null,
        title: null,
        commentsCount: null,
        htmlUrl: ghIssueReceipt?.externalUrl ?? null,
        memoCommentUrl,
        detail: "GitHub connector is unconfigured in quibble.config.json.",
      };
    }
    if (!issueNumber) {
      return {
        configured: true,
        checkedAt,
        ok: false,
        statusCode: null,
        latencyMs: 0,
        endpoint: null,
        issueNumber: null,
        state: null,
        title: null,
        commentsCount: null,
        htmlUrl: ghIssueReceipt?.externalUrl ?? null,
        memoCommentUrl,
        detail: "No GitHub Issue reference recorded on this run.",
      };
    }

    const endpoint = `repos/${encodeURIComponent(ghCfg.repoOwner)}/${encodeURIComponent(ghCfg.repoName)}/issues/${issueNumber}`;
    try {
      const res = await gateway.request({
        connector: "github",
        path: endpoint,
        method: "GET",
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "quibble-committee/0.1",
        },
        timeoutMs: ghCfg.timeoutMs,
        maxRetries: 0,
        responseSchema: GitHubLiveIssueSchema,
      });
      return {
        configured: true,
        checkedAt,
        ok: true,
        statusCode: res.status,
        latencyMs: res.latencyMs,
        endpoint: `GET /${endpoint}`,
        issueNumber: res.data.number,
        state: res.data.state,
        title: res.data.title ?? null,
        commentsCount: res.data.comments ?? null,
        htmlUrl: res.data.html_url,
        memoCommentUrl,
        detail: `Live GitHub API returned state=${res.data.state}, comments=${res.data.comments ?? "n/a"} in ${res.latencyMs}ms.`,
      };
    } catch (err) {
      return {
        configured: true,
        checkedAt,
        ok: false,
        statusCode: extractStatus(err),
        latencyMs: 0,
        endpoint: `GET /${endpoint}`,
        issueNumber,
        state: null,
        title: null,
        commentsCount: null,
        htmlUrl: ghIssueReceipt?.externalUrl ?? null,
        memoCommentUrl,
        detail: err instanceof Error ? err.message : String(err),
      };
    }
  };

  const checkSlack = async (): Promise<SlackLiveProof> => {
    const userCfg = getConnectorConfig(config, "slack");
    const botCfg = getConnectorConfig(config, "slack_bot");
    const useConnector: "slack" | "slack_bot" | null = isConnectorConfigured(userCfg)
      ? "slack"
      : isConnectorConfigured(botCfg)
        ? "slack_bot"
        : null;
    const { channel: parsedChannel, ts } = parseSlackChannelAndTs(slackBotReceipt, slackAuditReceipt);
    const channel =
      parsedChannel ??
      (userCfg.channelId && userCfg.channelId !== "C00000000" ? userCfg.channelId : null) ??
      (botCfg.channelId && botCfg.channelId !== "C00000000" ? botCfg.channelId : null);
    const timeoutMs = useConnector === "slack" ? userCfg.timeoutMs : botCfg.timeoutMs;

    if (!useConnector) {
      return {
        configured: false,
        checkedAt,
        ok: false,
        statusCode: null,
        latencyMs: 0,
        endpoint: null,
        channel,
        ts,
        permalink: slackAuditReceipt?.externalUrl ?? slackBotReceipt?.externalUrl ?? null,
        auditorHandle: null,
        matchedText: null,
        detail: "Slack connectors are unconfigured in quibble.config.json.",
      };
    }

    if (!channel || !ts) {
      return {
        configured: true,
        checkedAt,
        ok: false,
        statusCode: null,
        latencyMs: 0,
        endpoint: null,
        channel,
        ts,
        permalink: slackAuditReceipt?.externalUrl ?? slackBotReceipt?.externalUrl ?? null,
        auditorHandle: null,
        matchedText: null,
        detail: "No Slack channel/timestamp recorded on this run.",
      };
    }

    const endpoint = `conversations.history?channel=${channel}&latest=${ts}&limit=1`;
    try {
      const [histRes, authRes, permRes] = await Promise.all([
        gateway.request({
          connector: useConnector,
          path: "conversations.history",
          method: "GET",
          query: { channel, latest: ts, inclusive: "true", limit: 1 },
          timeoutMs,
          maxRetries: 0,
          responseSchema: SlackHistoryLiveSchema,
        }),
        gateway
          .request({
            connector: useConnector,
            path: "auth.test",
            method: "GET",
            timeoutMs,
            maxRetries: 0,
            responseSchema: SlackAuthLiveSchema,
          })
          .catch(() => null),
        gateway
          .request({
            connector: useConnector,
            path: "chat.getPermalink",
            method: "GET",
            query: { channel, message_ts: ts },
            timeoutMs,
            maxRetries: 0,
            responseSchema: SlackPermalinkSchema,
          })
          .catch(() => null),
      ]);

      const matched = histRes.data.messages.find((m) => m.ts === ts) ?? histRes.data.messages[0];
      const permalink =
        permRes?.data.ok && permRes.data.permalink
          ? permRes.data.permalink
          : slackAuditReceipt?.externalUrl ?? slackBotReceipt?.externalUrl ?? null;
      const auditorHandle = authRes?.data.ok && authRes.data.user ? `@${authRes.data.user}` : null;
      const ok = Boolean(histRes.data.ok && matched?.ts);

      return {
        configured: true,
        checkedAt,
        ok,
        statusCode: histRes.status,
        latencyMs: histRes.latencyMs,
        endpoint: `GET /${endpoint}`,
        channel,
        ts,
        permalink,
        auditorHandle,
        matchedText: matched?.text ? matched.text.replace(/\s+/g, " ").trim().slice(0, 180) : null,
        detail: ok
          ? `Live Slack conversations.history matched ts=${matched?.ts} via ${useConnector} (${auditorHandle ?? "verified"}) in ${histRes.latencyMs}ms.`
          : `Slack conversations.history returned ok=${String(histRes.data.ok)} (${histRes.data.error ?? "message not found"}).`,
      };
    } catch (err) {
      return {
        configured: true,
        checkedAt,
        ok: false,
        statusCode: extractStatus(err),
        latencyMs: 0,
        endpoint: `GET /${endpoint}`,
        channel,
        ts,
        permalink: slackAuditReceipt?.externalUrl ?? slackBotReceipt?.externalUrl ?? null,
        auditorHandle: null,
        matchedText: null,
        detail: err instanceof Error ? err.message : String(err),
      };
    }
  };

  const checkAgentMail = async (): Promise<AgentMailLiveProof> => {
    const mailCfg = getConnectorConfig(config, "agentmail");
    const mailId = parseMailId(mailReceipt);

    if (!isConnectorConfigured(mailCfg)) {
      return {
        configured: false,
        checkedAt,
        ok: false,
        statusCode: null,
        latencyMs: 0,
        endpoint: null,
        inboxId: mailCfg.inboxId,
        messageId: mailId,
        subject: null,
        sentAt: null,
        snippet: null,
        detail: "AgentMail connector is unconfigured in quibble.config.json.",
      };
    }

    if (mailId) {
      const msgEndpoint = `v0/inboxes/${encodeURIComponent(mailCfg.inboxId)}/messages/${encodeURIComponent(mailId)}`;
      try {
        const res = await gateway.request({
          connector: "agentmail",
          path: msgEndpoint,
          method: "GET",
          timeoutMs: mailCfg.timeoutMs,
          maxRetries: 0,
          responseSchema: AgentMailSingleMessageSchema,
        });
        const bodySnippet = (res.data.extracted_text ?? res.data.text ?? "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 180);
        return {
          configured: true,
          checkedAt,
          ok: true,
          statusCode: res.status,
          latencyMs: res.latencyMs,
          endpoint: `GET /${msgEndpoint}`,
          inboxId: mailCfg.inboxId,
          messageId: res.data.message_id ?? res.data.id ?? mailId,
          subject: res.data.subject ?? `[quibble:${summary.runId}] Official 1-Line Verdict`,
          sentAt: res.data.created_at ?? res.data.timestamp ?? null,
          snippet: bodySnippet || null,
          detail: `Live AgentMail message GET verified message_id=${res.data.message_id ?? res.data.id ?? mailId} in ${res.latencyMs}ms.`,
        };
      } catch {
        // Fall back to listing recent inbox messages if direct ID lookup differs across providers
      }
    }

    const listEndpoint = `v0/inboxes/${encodeURIComponent(mailCfg.inboxId)}/messages?limit=15`;
    try {
      const listRes = await gateway.request({
        connector: "agentmail",
        path: `v0/inboxes/${encodeURIComponent(mailCfg.inboxId)}/messages`,
        query: { limit: 15 },
        method: "GET",
        timeoutMs: mailCfg.timeoutMs,
        maxRetries: 0,
        responseSchema: AgentMailListMessagesSchema,
      });
      const hit = listRes.data.messages.find(
        (m) =>
          (mailId && (m.message_id === mailId || m.id === mailId)) ||
          (m.subject ?? "").includes(summary.runId),
      );
      const bodySnippet = (hit?.extracted_text ?? hit?.text ?? "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 180);
      return {
        configured: true,
        checkedAt,
        ok: listRes.status === 200,
        statusCode: listRes.status,
        latencyMs: listRes.latencyMs,
        endpoint: `GET /${listEndpoint}`,
        inboxId: mailCfg.inboxId,
        messageId: hit?.message_id ?? hit?.id ?? mailId,
        subject: hit?.subject ?? null,
        sentAt: hit?.created_at ?? hit?.timestamp ?? null,
        snippet: bodySnippet || null,
        detail: hit
          ? `Live AgentMail inbox read-back matched run thread (${hit.message_id ?? hit.id}) in ${listRes.latencyMs}ms.`
          : `Live AgentMail inbox reachable (200 OK in ${listRes.latencyMs}ms, ${listRes.data.messages.length} recent messages).`,
      };
    } catch (err) {
      return {
        configured: true,
        checkedAt,
        ok: false,
        statusCode: extractStatus(err),
        latencyMs: 0,
        endpoint: `GET /${listEndpoint}`,
        inboxId: mailCfg.inboxId,
        messageId: mailId,
        subject: null,
        sentAt: null,
        snippet: null,
        detail: err instanceof Error ? err.message : String(err),
      };
    }
  };

  const checkPinecone = async (): Promise<PineconeLiveProof> => {
    const pcCfg = getConnectorConfig(config, "pinecone");
    const upsertedDocId = pineconeReceipt?.writeRef ?? summary.runId;
    if (!isConnectorConfigured(pcCfg)) {
      return {
        configured: false,
        checkedAt,
        ok: false,
        statusCode: null,
        latencyMs: 0,
        endpoint: null,
        namespace: pcCfg.namespace,
        totalVectorCount: null,
        upsertedDocId,
        matchedCount: 0,
        detail: "Pinecone connector is unconfigured in quibble.config.json.",
      };
    }

    const statsEndpoint = "describe_index_stats";
    const headers = {
      "Content-Type": "application/json",
      "X-Pinecone-Api-Version": pcCfg.apiVersion,
    };

    try {
      const [statsRes, searchRes] = await Promise.all([
        gateway.request({
          connector: "pinecone",
          path: statsEndpoint,
          method: "POST",
          headers,
          timeoutMs: pcCfg.timeoutMs,
          maxRetries: 0,
          responseSchema: PineconeStatsLiveSchema,
          body: {},
        }),
        gateway
          .request({
            connector: "pinecone",
            path: `namespaces/${encodeURIComponent(pcCfg.namespace)}/documents/search`,
            method: "POST",
            headers,
            timeoutMs: pcCfg.timeoutMs,
            maxRetries: 0,
            responseSchema: PineconeSearchLiveSchema,
            body: {
              top_k: 5,
              score_by: [{ type: "embed", fields: ["chunk_text"], query: summary.prompt }],
              include_fields: ["chunk_text", "runId"],
            },
          })
          .catch(() => null),
      ]);

      const totalVectorCount =
        statsRes.data.namespaces[pcCfg.namespace]?.vectorCount ??
        statsRes.data.totalVectorCount ??
        null;
      const matches = searchRes?.data.matches ?? [];
      const selfFound = matches.some((m) => m._id === upsertedDocId);

      return {
        configured: true,
        checkedAt,
        ok: true,
        statusCode: statsRes.status,
        latencyMs: statsRes.latencyMs,
        endpoint: `POST /${statsEndpoint}`,
        namespace: pcCfg.namespace,
        totalVectorCount,
        upsertedDocId,
        matchedCount: matches.length,
        detail: `Live Pinecone namespace "${pcCfg.namespace}" has ${totalVectorCount ?? "?"} vectors (${selfFound ? `confirmed _id=${upsertedDocId}` : `${matches.length} hits fetched`} in ${statsRes.latencyMs}ms).`,
      };
    } catch (err) {
      return {
        configured: true,
        checkedAt,
        ok: false,
        statusCode: extractStatus(err),
        latencyMs: 0,
        endpoint: `POST /${statsEndpoint}`,
        namespace: pcCfg.namespace,
        totalVectorCount: null,
        upsertedDocId,
        matchedCount: 0,
        detail: err instanceof Error ? err.message : String(err),
      };
    }
  };

  const [github, slack, agentmail, pinecone] = await Promise.all([
    checkGitHub(),
    checkSlack(),
    checkAgentMail(),
    checkPinecone(),
  ]);

  return RunLiveProofsResponseSchema.parse({
    runId: summary.runId,
    checkedAt,
    authMode: "fly_gateway_zero_secrets",
    github,
    slack,
    agentmail,
    pinecone,
  });
}
