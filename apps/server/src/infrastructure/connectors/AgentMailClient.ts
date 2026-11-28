import crypto from "node:crypto";
import { z } from "zod";
import {
  getConnectorConfig,
  isConnectorConfigured,
  type QuibbleConfig,
} from "../config/quibble.config.js";
import type { GatewayClient } from "../gateway/GatewayClient.js";

const AgentMailSendResponseSchema = z.object({
  message_id: z.string().optional(),
  id: z.string().optional(),
  thread_id: z.string().optional(),
});

const AgentMailListMessagesResponseSchema = z.object({
  messages: z
    .array(
      z.object({
        message_id: z.string().optional(),
        id: z.string().optional(),
        from: z.string().optional(),
        subject: z.string().optional(),
        text: z.string().optional(),
        extracted_text: z.string().optional(),
        created_at: z.string().optional(),
      }),
    )
    .default([]),
});

export interface OffendedNoticeResult {
  readonly noticeId: string;
  readonly dispatched: boolean;
  readonly mode: "connector" | "local-composer-only";
  readonly statusMessage: string;
  readonly subject: string;
  readonly bodyText: string;
}

export interface InboundApologyMessage {
  readonly messageId: string;
  readonly from: string;
  readonly subject: string;
  readonly body: string;
  readonly receivedAt: string;
}

export class AgentMailClient {
  private readonly config: Readonly<QuibbleConfig>;
  private readonly gateway: GatewayClient;

  constructor(config: Readonly<QuibbleConfig>, gateway: GatewayClient) {
    this.config = config;
    this.gateway = gateway;
  }

  async sendOffendedNotice(input: {
    readonly runId: string;
    readonly offenseReason: string;
    readonly checkpointId: string;
    readonly recipientEmail?: string | null;
  }): Promise<OffendedNoticeResult> {
    const cfg = getConnectorConfig(this.config, "agentmail");
    const recipient = input.recipientEmail?.trim() || cfg.defaultRecipient;
    const subject = `[quibble:${input.runId}] Notice of Injured Committee Feelings`;
    const bodyText = [
      "OFFICIAL COMMITTEE HOSTAGE NOTICE",
      `Docket Run ID: ${input.runId}`,
      `Fly Checkpoint Snapshot: ${input.checkpointId}`,
      `Cited Grievance: ${input.offenseReason}`,
      "",
      "The committee has sealed your 1-line verdict inside an AES-256-GCM encrypted vault on disk.",
      "Reply to this notice (or submit via the in-app Sincerity Tribunal) with a genuine apology addressing the emotional labor of five isolated Linux VMs.",
      "Apology threshold: 70/100 sincerity. Refusal triggers immediate Fly Checkpoint Restore rollback.",
    ].join("\n");

    if (!isConnectorConfigured(cfg)) {
      const localNoticeId = `local-notice-${crypto.randomBytes(4).toString("hex")}`;
      return {
        noticeId: localNoticeId,
        dispatched: false,
        mode: "local-composer-only",
        statusMessage:
          "AgentMail connector unconfigured; hostage notice staged for in-app Apology Composer.",
        subject,
        bodyText,
      };
    }

    try {
      const response = await this.gateway.request({
        connector: "agentmail",
        path: `v0/inboxes/${encodeURIComponent(cfg.inboxId)}/messages/send`,
        method: "POST",
        timeoutMs: cfg.timeoutMs,
        maxRetries: 1,
        responseSchema: AgentMailSendResponseSchema,
        body: {
          to: [recipient],
          subject,
          text: bodyText,
        },
      });

      const noticeId =
        response.data.message_id ??
        response.data.id ??
        `agentmail-${crypto.randomBytes(4).toString("hex")}`;

      return {
        noticeId,
        dispatched: true,
        mode: "connector",
        statusMessage: `Dispatched Notice of Injured Committee Feelings via AgentMail to ${recipient}`,
        subject,
        bodyText,
      };
    } catch (err) {
      const fallbackId = `fallback-notice-${crypto.randomBytes(4).toString("hex")}`;
      return {
        noticeId: fallbackId,
        dispatched: false,
        mode: "local-composer-only",
        statusMessage: `AgentMail dispatch failed (${err instanceof Error ? err.message : String(err)}); interactive in-app Apology Composer remains active.`,
        subject,
        bodyText,
      };
    }
  }

  async pollApologyReplies(
    runId: string,
    seenMessageIds: ReadonlySet<string>,
  ): Promise<InboundApologyMessage[]> {
    const cfg = getConnectorConfig(this.config, "agentmail");
    if (!isConnectorConfigured(cfg)) {
      return [];
    }

    try {
      const response = await this.gateway.request({
        connector: "agentmail",
        path: `v0/inboxes/${encodeURIComponent(cfg.inboxId)}/messages`,
        method: "GET",
        timeoutMs: cfg.timeoutMs,
        maxRetries: 1,
        responseSchema: AgentMailListMessagesResponseSchema,
      });

      const matches: InboundApologyMessage[] = [];
      for (const msg of response.data.messages) {
        const messageId = msg.message_id ?? msg.id;
        if (!messageId || seenMessageIds.has(messageId)) {
          continue;
        }
        const subject = msg.subject ?? "";
        const body = (msg.extracted_text ?? msg.text ?? "").trim();
        const from = msg.from ?? "";

        // Ignore our own outbound committee notice and match replies referencing this runId
        if (from.toLowerCase() === cfg.inboxId.toLowerCase()) {
          continue;
        }
        if (
          body.length > 0 &&
          (subject.includes(runId) || body.includes(runId))
        ) {
          matches.push({
            messageId,
            from,
            subject,
            body,
            receivedAt: msg.created_at ?? new Date().toISOString(),
          });
        }
      }
      return matches;
    } catch {
      return [];
    }
  }
}
