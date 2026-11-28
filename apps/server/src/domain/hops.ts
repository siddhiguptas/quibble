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
    id: "intake-agentmail",
    order: 1,
    provider: "agentmail",
    title: "Intake Docket Verification",
    justification:
      "Certifies that the petitioner's request entered through an auditable inbox or web intake channel.",
  },
  {
    id: "llm-consensus",
    order: 2,
    provider: "groq",
    title: "LLM Transcript Hash Seal",
    justification:
      "Verifies the committee debate digest against the primary Groq or OpenRouter failover model record.",
  },
  {
    id: "pinecone-precedent",
    order: 3,
    provider: "pinecone",
    title: "Pinecone Precedent Upsert",
    justification:
      "Archives the task vector into long-term grudge memory and reads back the vector ID.",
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
    id: "box-notarize-memo",
    order: 5,
    provider: "box",
    title: "Box Notarized Archive",
    justification:
      "Uploads the 1-page notarized Markdown decision memo to Box and confirms its SHA-1 checksum.",
  },
  {
    id: "slack-briefing",
    order: 6,
    provider: "slack",
    title: "Slack Executive Broadcast",
    justification:
      "Dispatches an executive decision card to Slack and reads back the message timestamp.",
  },
  {
    id: "pushover-alert",
    order: 7,
    provider: "pushover",
    title: "Pushover Mobile Pager",
    justification:
      "Triggers a physical mobile notification hop and verifies the Pushover delivery receipt.",
  },
  {
    id: "agentmail-deliver",
    order: 8,
    provider: "agentmail",
    title: "AgentMail Dispatch & GitHub Seal",
    justification:
      "Delivers the final 1-line answer with archive links and closes the GitHub Issue as Bureaucracy Satisfied.",
  },
];

export const HOP_DEFINITION_BY_ID: Readonly<Record<HopId, HopDefinition>> = {
  "intake-agentmail": HOP_DEFINITIONS[0]!,
  "llm-consensus": HOP_DEFINITIONS[1]!,
  "pinecone-precedent": HOP_DEFINITIONS[2]!,
  "github-open-issue": HOP_DEFINITIONS[3]!,
  "box-notarize-memo": HOP_DEFINITIONS[4]!,
  "slack-briefing": HOP_DEFINITIONS[5]!,
  "pushover-alert": HOP_DEFINITIONS[6]!,
  "agentmail-deliver": HOP_DEFINITIONS[7]!,
};
