import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  AbsurdityMetricsSchema,
  CommitteeMessageEventSchema,
  CommitteePhaseSchema,
  EnvProofAuditSchema,
  ExecutionModeSchema,
  HopReceiptSchema,
  HostageStateSchema,
  OsProofArtifactEventSchema,
  PrecedentEntrySchema,
  QuibbleSSEEventSchema,
  type AbsurdityMetrics,
  type CommitteeMessageEvent,
  type CommitteePhase,
  type EnvProofAudit,
  type ExecutionMode,
  type HopReceipt,
  type HopSabotageState,
  type HostageState,
  type OsProofArtifactEvent,
  type PrecedentEntry,
  type QuibbleSSEEvent,
  type RunListItem,
  type RunListResponse,
  type RunSummary,
  type SpriteTelemetry,
} from "@quibble/shared";

interface RunRow {
  run_id: string;
  prompt: string;
  phase: string;
  execution_mode: string;
  recipient_email: string | null;
  one_line_verdict: string | null;
  formal_memo_markdown: string | null;
  absurdity_justification: string | null;
  impatience_detected: number;
  pre_run_checkpoint_id: string | null;
  metrics_json: string | null;
  env_proof_json: string | null;
  verification_json: string | null;
  created_at: string;
  updated_at: string;
}

interface HostageRow {
  run_id: string;
  status: string;
  vault_file_path: string | null;
  locked_file_path: string | null;
  checkpoint_id: string | null;
  pre_run_checkpoint_id: string | null;
  sincerity_score: number | null;
  apology_critique: string | null;
  ransom_notice_id: string | null;
  offense_reason: string | null;
  attempts: number;
  email_dispatched: number;
  email_status: string | null;
}

interface JsonPayloadRow {
  payload_json: string;
}

interface PrecedentRow {
  id: string;
  prompt: string;
  offense: string;
  outcome: string;
  source: string;
  created_at: string;
}

export class SqliteStateStore {
  private readonly db: DatabaseSync;
  readonly dbPath: string;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
    if (dbPath !== ":memory:") {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA foreign_keys = ON;");
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS runs (
        run_id TEXT PRIMARY KEY,
        prompt TEXT NOT NULL,
        phase TEXT NOT NULL,
        execution_mode TEXT NOT NULL,
        recipient_email TEXT,
        one_line_verdict TEXT,
        formal_memo_markdown TEXT,
        absurdity_justification TEXT,
        impatience_detected INTEGER NOT NULL DEFAULT 0,
        pre_run_checkpoint_id TEXT,
        metrics_json TEXT,
        env_proof_json TEXT,
        verification_json TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS debate_turns (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        turn_index INTEGER NOT NULL,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (run_id) REFERENCES runs(run_id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_debate_turns_run ON debate_turns(run_id, turn_index);

      CREATE TABLE IF NOT EXISTS hostage_locks (
        run_id TEXT PRIMARY KEY,
        status TEXT NOT NULL,
        vault_file_path TEXT,
        locked_file_path TEXT,
        checkpoint_id TEXT,
        pre_run_checkpoint_id TEXT,
        sincerity_score INTEGER,
        apology_critique TEXT,
        ransom_notice_id TEXT,
        offense_reason TEXT,
        attempts INTEGER NOT NULL DEFAULT 0,
        email_dispatched INTEGER NOT NULL DEFAULT 0,
        email_status TEXT,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (run_id) REFERENCES runs(run_id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS hop_receipts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        hop_index INTEGER NOT NULL,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (run_id) REFERENCES runs(run_id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_hop_receipts_run ON hop_receipts(run_id, hop_index);

      CREATE TABLE IF NOT EXISTS precedent_grudges (
        id TEXT PRIMARY KEY,
        prompt TEXT NOT NULL,
        offense TEXT NOT NULL,
        outcome TEXT NOT NULL,
        source TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS run_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (run_id) REFERENCES runs(run_id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_run_events_run ON run_events(run_id, id);
    `);
  }

  createRun(input: {
    readonly runId: string;
    readonly prompt: string;
    readonly executionMode: ExecutionMode;
    readonly recipientEmail?: string | null;
    readonly phase?: CommitteePhase;
  }): void {
    const now = new Date().toISOString();
    const phase = input.phase ?? "convening";
    this.db
      .prepare(
        `INSERT INTO runs (
          run_id, prompt, phase, execution_mode, recipient_email, impatience_detected, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
      )
      .run(
        input.runId,
        input.prompt,
        phase,
        input.executionMode,
        input.recipientEmail ?? null,
        now,
        now,
      );

    this.upsertHostageState(input.runId, {
      status: "none",
      vaultFilePath: null,
      lockedFilePath: null,
      checkpointId: null,
      preRunCheckpointId: null,
      sincerityScore: null,
      apologyCritique: null,
      ransomNoticeId: null,
      offenseReason: null,
      attempts: 0,
      emailDispatched: false,
      emailStatus: null,
    });
  }

  getRunRecord(runId: string): {
    readonly runId: string;
    readonly prompt: string;
    readonly phase: CommitteePhase;
    readonly executionMode: ExecutionMode;
    readonly recipientEmail: string | null;
    readonly oneLineVerdict: string | null;
    readonly formalMemoMarkdown: string | null;
    readonly absurdityJustification: string | null;
    readonly impatienceDetected: boolean;
    readonly preRunCheckpointId: string | null;
    readonly createdAt: string;
    readonly updatedAt: string;
  } | null {
    const row = this.db
      .prepare("SELECT * FROM runs WHERE run_id = ?")
      .get(runId) as RunRow | undefined;
    if (!row) {
      return null;
    }

    return {
      runId: row.run_id,
      prompt: row.prompt,
      phase: CommitteePhaseSchema.parse(row.phase),
      executionMode: ExecutionModeSchema.parse(row.execution_mode),
      recipientEmail: row.recipient_email,
      oneLineVerdict: row.one_line_verdict,
      formalMemoMarkdown: row.formal_memo_markdown,
      absurdityJustification: row.absurdity_justification,
      impatienceDetected: row.impatience_detected === 1,
      preRunCheckpointId: row.pre_run_checkpoint_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  updateRunPhase(runId: string, phase: CommitteePhase): void {
    this.db
      .prepare("UPDATE runs SET phase = ?, updated_at = ? WHERE run_id = ?")
      .run(phase, new Date().toISOString(), runId);
  }

  savePreRunCheckpoint(runId: string, checkpointId: string): void {
    const now = new Date().toISOString();
    this.db
      .prepare("UPDATE runs SET pre_run_checkpoint_id = ?, updated_at = ? WHERE run_id = ?")
      .run(checkpointId, now, runId);
    this.db
      .prepare("UPDATE hostage_locks SET pre_run_checkpoint_id = ?, updated_at = ? WHERE run_id = ?")
      .run(checkpointId, now, runId);
  }

  markImpatienceDetected(runId: string, detected: boolean): void {
    this.db
      .prepare("UPDATE runs SET impatience_detected = ?, updated_at = ? WHERE run_id = ?")
      .run(detected ? 1 : 0, new Date().toISOString(), runId);
  }

  appendDebateTurn(turn: CommitteeMessageEvent): void {
    this.db
      .prepare(
        "INSERT INTO debate_turns (run_id, turn_index, payload_json, created_at) VALUES (?, ?, ?, ?)",
      )
      .run(turn.runId, turn.turnIndex, JSON.stringify(turn), turn.timestamp);
  }

  listDebateTurns(runId: string): CommitteeMessageEvent[] {
    const rows = this.db
      .prepare("SELECT payload_json FROM debate_turns WHERE run_id = ? ORDER BY turn_index ASC")
      .all(runId) as unknown as JsonPayloadRow[];
    return rows.map((row) => CommitteeMessageEventSchema.parse(JSON.parse(row.payload_json)));
  }

  saveEnvProof(runId: string, proof: EnvProofAudit): void {
    this.db
      .prepare("UPDATE runs SET env_proof_json = ?, updated_at = ? WHERE run_id = ?")
      .run(JSON.stringify(proof), new Date().toISOString(), runId);
  }

  saveVerificationScript(runId: string, verification: OsProofArtifactEvent): void {
    this.db
      .prepare("UPDATE runs SET verification_json = ?, updated_at = ? WHERE run_id = ?")
      .run(JSON.stringify(verification), new Date().toISOString(), runId);
  }

  saveVerdict(input: {
    readonly runId: string;
    readonly oneLineVerdict: string;
    readonly formalMemoMarkdown: string;
    readonly absurdityJustification: string;
    readonly impatienceDetected: boolean;
    readonly metrics: AbsurdityMetrics;
  }): void {
    this.db
      .prepare(
        `UPDATE runs SET
          one_line_verdict = ?,
          formal_memo_markdown = ?,
          absurdity_justification = ?,
          impatience_detected = ?,
          metrics_json = ?,
          updated_at = ?
        WHERE run_id = ?`,
      )
      .run(
        input.oneLineVerdict,
        input.formalMemoMarkdown,
        input.absurdityJustification,
        input.impatienceDetected ? 1 : 0,
        JSON.stringify(input.metrics),
        new Date().toISOString(),
        input.runId,
      );
  }

  updateMetrics(runId: string, metrics: AbsurdityMetrics): void {
    this.db
      .prepare("UPDATE runs SET metrics_json = ?, updated_at = ? WHERE run_id = ?")
      .run(JSON.stringify(metrics), new Date().toISOString(), runId);
  }

  clearVerdictOnRestore(runId: string): void {
    this.db
      .prepare(
        `UPDATE runs SET
          one_line_verdict = NULL,
          formal_memo_markdown = NULL,
          absurdity_justification = NULL,
          updated_at = ?
        WHERE run_id = ?`,
      )
      .run(new Date().toISOString(), runId);
  }

  saveHopReceipt(runId: string, receipt: HopReceipt): void {
    this.db
      .prepare(
        "INSERT INTO hop_receipts (run_id, hop_index, payload_json, created_at) VALUES (?, ?, ?, ?)",
      )
      .run(runId, receipt.order, JSON.stringify(receipt), receipt.timestamp);
  }

  listHopReceipts(runId: string): HopReceipt[] {
    const rows = this.db
      .prepare("SELECT payload_json FROM hop_receipts WHERE run_id = ? ORDER BY hop_index ASC, id ASC")
      .all(runId) as unknown as JsonPayloadRow[];
    return rows.map((row) => HopReceiptSchema.parse(JSON.parse(row.payload_json)));
  }

  upsertHostageState(runId: string, state: HostageState): void {
    const validated = HostageStateSchema.parse(state);
    this.db
      .prepare(
        `INSERT INTO hostage_locks (
          run_id, status, vault_file_path, locked_file_path, checkpoint_id,
          pre_run_checkpoint_id, sincerity_score, apology_critique, ransom_notice_id,
          offense_reason, attempts, email_dispatched, email_status, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(run_id) DO UPDATE SET
          status = excluded.status,
          vault_file_path = excluded.vault_file_path,
          locked_file_path = excluded.locked_file_path,
          checkpoint_id = excluded.checkpoint_id,
          pre_run_checkpoint_id = COALESCE(excluded.pre_run_checkpoint_id, hostage_locks.pre_run_checkpoint_id),
          sincerity_score = excluded.sincerity_score,
          apology_critique = excluded.apology_critique,
          ransom_notice_id = excluded.ransom_notice_id,
          offense_reason = excluded.offense_reason,
          attempts = excluded.attempts,
          email_dispatched = excluded.email_dispatched,
          email_status = excluded.email_status,
          updated_at = excluded.updated_at`,
      )
      .run(
        runId,
        validated.status,
        validated.vaultFilePath,
        validated.lockedFilePath,
        validated.checkpointId,
        validated.preRunCheckpointId,
        validated.sincerityScore,
        validated.apologyCritique,
        validated.ransomNoticeId,
        validated.offenseReason,
        validated.attempts,
        validated.emailDispatched ? 1 : 0,
        validated.emailStatus,
        new Date().toISOString(),
      );
  }

  getHostageState(runId: string): HostageState {
    const row = this.db
      .prepare("SELECT * FROM hostage_locks WHERE run_id = ?")
      .get(runId) as HostageRow | undefined;

    if (!row) {
      return {
        status: "none",
        vaultFilePath: null,
        lockedFilePath: null,
        checkpointId: null,
        preRunCheckpointId: null,
        sincerityScore: null,
        apologyCritique: null,
        ransomNoticeId: null,
        offenseReason: null,
        attempts: 0,
        emailDispatched: false,
        emailStatus: null,
      };
    }

    return HostageStateSchema.parse({
      status: row.status,
      vaultFilePath: row.vault_file_path,
      lockedFilePath: row.locked_file_path,
      checkpointId: row.checkpoint_id,
      preRunCheckpointId: row.pre_run_checkpoint_id,
      sincerityScore: row.sincerity_score,
      apologyCritique: row.apology_critique,
      ransomNoticeId: row.ransom_notice_id,
      offenseReason: row.offense_reason,
      attempts: row.attempts,
      emailDispatched: row.email_dispatched === 1,
      emailStatus: row.email_status,
    });
  }

  addPrecedentGrudge(entry: Omit<PrecedentEntry, "score" | "createdAt"> & { createdAt?: string }): PrecedentEntry {
    const createdAt = entry.createdAt ?? new Date().toISOString();
    const record: PrecedentEntry = PrecedentEntrySchema.parse({
      id: entry.id,
      prompt: entry.prompt,
      offense: entry.offense,
      outcome: entry.outcome,
      source: entry.source,
      score: null,
      createdAt,
    });

    this.db
      .prepare(
        `INSERT INTO precedent_grudges (id, prompt, offense, outcome, source, created_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           offense = excluded.offense,
           outcome = excluded.outcome,
           created_at = excluded.created_at`,
      )
      .run(
        record.id,
        record.prompt,
        record.offense,
        record.outcome,
        record.source,
        record.createdAt,
      );

    return record;
  }

  queryPrecedentGrudges(prompt: string, limit = 5): PrecedentEntry[] {
    const rows = this.db
      .prepare("SELECT * FROM precedent_grudges ORDER BY created_at DESC LIMIT 25")
      .all() as unknown as PrecedentRow[];

    const promptTokens = new Set(
      prompt
        .toLowerCase()
        .split(/\W+/)
        .filter((t) => t.length >= 3),
    );

    const scored = rows.map((row) => {
      const textTokens = `${row.prompt} ${row.offense} ${row.outcome}`
        .toLowerCase()
        .split(/\W+/);
      let overlap = 0;
      for (const tok of textTokens) {
        if (promptTokens.has(tok)) {
          overlap += 1;
        }
      }
      const grudgeBoost = row.outcome.toLowerCase().includes("refused") ? 0.5 : 0;
      const score = Number((0.4 + overlap * 0.12 + grudgeBoost).toFixed(2));
      return PrecedentEntrySchema.parse({
        id: row.id,
        prompt: row.prompt,
        offense: row.offense,
        outcome: row.outcome,
        source: row.source === "pinecone" ? "pinecone" : "local_ledger",
        score,
        createdAt: row.created_at,
      });
    });

    scored.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    return scored.slice(0, limit);
  }

  appendRunEvent(runId: string, event: QuibbleSSEEvent): void {
    this.db
      .prepare(
        "INSERT INTO run_events (run_id, event_type, payload_json, created_at) VALUES (?, ?, ?, ?)",
      )
      .run(runId, event.type, JSON.stringify(event), new Date().toISOString());
  }

  listRunEvents(runId: string): QuibbleSSEEvent[] {
    const rows = this.db
      .prepare("SELECT payload_json FROM run_events WHERE run_id = ? ORDER BY id ASC")
      .all(runId) as unknown as JsonPayloadRow[];
    return rows.map((row) => QuibbleSSEEventSchema.parse(JSON.parse(row.payload_json)));
  }

  listRunsGrouped(limit = 50): RunListResponse {
    const rows = this.db
      .prepare(
        `SELECT r.run_id, r.prompt, r.phase, r.execution_mode, r.impatience_detected, r.created_at, r.updated_at,
                COALESCE(h.status, 'none') AS hostage_status
         FROM runs r
         LEFT JOIN hostage_locks h ON h.run_id = r.run_id
         ORDER BY r.created_at DESC
         LIMIT ?`,
      )
      .all(limit) as unknown as Array<{
      run_id: string;
      prompt: string;
      phase: string;
      execution_mode: string;
      impatience_detected: number;
      created_at: string;
      updated_at: string;
      hostage_status: string;
    }>;

    const todayDatePrefix = new Date().toISOString().slice(0, 10);
    const today: RunListItem[] = [];
    const earlier: RunListItem[] = [];
    const runs: RunListItem[] = [];

    for (const row of rows) {
      const item: RunListItem = {
        runId: row.run_id,
        prompt: row.prompt,
        phase: CommitteePhaseSchema.parse(row.phase),
        executionMode: ExecutionModeSchema.parse(row.execution_mode),
        impatienceDetected: row.impatience_detected === 1,
        hostageStatus: HostageStateSchema.shape.status.parse(row.hostage_status),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
      runs.push(item);
      if (row.created_at.startsWith(todayDatePrefix)) {
        today.push(item);
      } else {
        earlier.push(item);
      }
    }

    return { today, earlier, runs };
  }

  getRunSummary(
    runId: string,
    sabotage: HopSabotageState[],
    sprites: SpriteTelemetry[],
  ): RunSummary | null {
    const row = this.db
      .prepare("SELECT * FROM runs WHERE run_id = ?")
      .get(runId) as RunRow | undefined;
    if (!row) {
      return null;
    }

    const phase = CommitteePhaseSchema.parse(row.phase);
    const hostage = this.getHostageState(runId);
    const hideVerdict =
      phase === "hostage_locked" ||
      phase === "restored" ||
      phase === "failed" ||
      hostage.status === "locked" ||
      hostage.status === "apology_rejected" ||
      hostage.status === "checkpoint_restored";

    return {
      runId: row.run_id,
      prompt: row.prompt,
      phase,
      executionMode: ExecutionModeSchema.parse(row.execution_mode),
      oneLineVerdict: hideVerdict ? null : row.one_line_verdict,
      formalMemoMarkdown: hideVerdict ? null : row.formal_memo_markdown,
      absurdityJustification: hideVerdict ? null : row.absurdity_justification,
      impatienceDetected: row.impatience_detected === 1,
      preRunCheckpointId: row.pre_run_checkpoint_id,
      metrics: row.metrics_json
        ? AbsurdityMetricsSchema.parse(JSON.parse(row.metrics_json))
        : null,
      turns: this.listDebateTurns(runId),
      verification: row.verification_json
        ? OsProofArtifactEventSchema.parse(JSON.parse(row.verification_json))
        : null,
      hops: this.listHopReceipts(runId),
      hostage,
      sprites,
      envProof: row.env_proof_json
        ? EnvProofAuditSchema.parse(JSON.parse(row.env_proof_json))
        : null,
      sabotage,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  close(): void {
    this.db.close();
  }
}
