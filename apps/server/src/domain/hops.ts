import type { ConnectorKey, HopId } from "@quibble/shared";

export interface HopDefinition {
  readonly id: HopId;
  readonly order: number;
  readonly provider: ConnectorKey;
  readonly title: string;
  readonly justification: string;
}

export const HOP_DEFINITIONS: readonly HopDefinition[] = [
  {
    id: "intake-verify",
    order: 1,
    provider: "agentmail",
    title: "Intake Docket Verification",
    justification:
      "Certifies that the petitioner's request entered through an auditable AgentMail inbox or web intake channel.",
  },
  {
    id: "llm-consensus",
    order: 2,
    provider: "groq",
    title: "LLM Transcript Hash Seal",
    justification:
      "Verifies the committee debate digest across Groq, Ollama, and OpenRouter failover model records.",
  },
  {
    id: "pinecone-precedent",
    order: 3,
    provider: "pinecone",
    title: "Pinecone Precedent Upsert",
    justification:
      "Archives the task vector into long-term grudge memory and reads back index vector stats.",
  },
  {
    id: "github-open-issue",
    order: 4,
    provider: "github",
    title: "GitHub Public Record Open",
    justification:
      "Files an official public GitHub Issue preserving all dissenting memos before reading back issue state.",
  },
  {
    id: "github-notarize-gist",
    order: 5,
    provider: "github",
    title: "Notarize 1-Page Memo via GitHub Gist",
    justification:
      "Notarizes the formal 1-page Markdown memo as a GitHub Gist (or formatted Issue notarization comment) and verifies read-back.",
  },
  {
    id: "slack-bot-decree",
    order: 6,
    provider: "slack_bot",
    title: "Slack Bot Executive Decree",
    justification:
      "Dispatches the committee executive decree with GitHub links via the Slack Bot connector.",
  },
  {
    id: "slack-user-audit",
    order: 7,
    provider: "slack",
    title: "Slack User History Audit",
    justification:
      "Independently cross-verifies the bot's posted message timestamp via the connected human Slack user connector.",
  },
  {
    id: "agentmail-deliver-and-close",
    order: 8,
    provider: "agentmail",
    title: "AgentMail Deliver & GitHub Seal",
    justification:
      "Delivers the final 1-line verdict with GitHub links via AgentMail and closes the GitHub Issue as Bureaucracy Satisfied.",
  },
];

export const HOP_DEFINITION_BY_ID: Readonly<Record<HopId, HopDefinition>> = {
  "intake-verify": HOP_DEFINITIONS[0]!,
  "llm-consensus": HOP_DEFINITIONS[1]!,
  "pinecone-precedent": HOP_DEFINITIONS[2]!,
  "github-open-issue": HOP_DEFINITIONS[3]!,
  "github-notarize-gist": HOP_DEFINITIONS[4]!,
  "slack-bot-decree": HOP_DEFINITIONS[5]!,
  "slack-user-audit": HOP_DEFINITIONS[6]!,
  "agentmail-deliver-and-close": HOP_DEFINITIONS[7]!,
};
