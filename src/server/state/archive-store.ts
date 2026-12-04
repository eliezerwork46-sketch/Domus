import { getInstitutionByCode, type MemberRole } from "../../core/institutions";
import type { NormalizedSyncBatch } from "../connectors/pluggy-client";

export interface ArchivedAccountSnapshot {
  pluggyAccountId: string;
  name: string;
  accountType: "CHECKING" | "SAVINGS" | "CREDIT_CARD" | "PAYMENT";
  balanceCents: string;
}

export interface ArchivedTransactionSnapshot {
  pluggyTxId: string;
  pluggyAccountId: string;
  txDate: string;
  amountCents: string;
  descriptionRaw: string;
  installmentNum: number | null;
  installmentTotal: number | null;
  rawVaultCompressed: string;
}

export interface ArchivedBankRecord {
  id: string;
  memberRole: MemberRole;
  institutionCode: "CAIXA" | "INTER" | "BEMOL" | "STONE";
  institutionName: string;
  pluggyItemId: string;
  freedPluggySlot: boolean;
  accountsCount: number;
  transactionsCount: number;
  closingBalanceCents: string;
  downloadedAt: string;
  accounts: ArchivedAccountSnapshot[];
  transactions: ArchivedTransactionSnapshot[];
}

type PostgresSql = ReturnType<typeof import("postgres")>;
let cachedSql: PostgresSql | null = null;
let archiveSchemaReady = false;
let localArchiveMemory: ArchivedBankRecord[] = [];

async function getArchivePgSql(): Promise<PostgresSql | null> {
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (!dbUrl) return null;

  if (!cachedSql) {
    const pgMod = await import("postgres");
    const postgres = pgMod.default ?? (pgMod as unknown as typeof pgMod.default);
    cachedSql = postgres(dbUrl, { prepare: false, max: 3 });
  }

  if (!archiveSchemaReady) {
    await cachedSql`
      CREATE TABLE IF NOT EXISTS domus_archive_vault (
        id TEXT PRIMARY KEY,
        member_role TEXT NOT NULL,
        institution_code TEXT NOT NULL,
        institution_name TEXT NOT NULL,
        pluggy_item_id TEXT NOT NULL,
        freed_pluggy_slot BOOLEAN NOT NULL DEFAULT true,
        accounts_count INTEGER NOT NULL DEFAULT 0,
        transactions_count INTEGER NOT NULL DEFAULT 0,
        closing_balance_cents BIGINT NOT NULL DEFAULT 0,
        downloaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        payload JSONB NOT NULL
      )
    `;
    archiveSchemaReady = true;
  }

  return cachedSql;
}

export function buildArchivedBankRecord(
  batch: NormalizedSyncBatch,
  pluggyItemId: string
): ArchivedBankRecord {
  const inst = getInstitutionByCode(batch.institutionCode);
  const code = batch.institutionCode as "CAIXA" | "INTER" | "BEMOL" | "STONE";
  let closingBalance = 0n;
  for (const acc of batch.accounts) {
    if (acc.accountType !== "CREDIT_CARD") {
      closingBalance += acc.balanceCents;
    }
  }

  return {
    id: `arch-${batch.memberRole}-${code.toLowerCase()}-${pluggyItemId.slice(0, 8)}`,
    memberRole: batch.memberRole,
    institutionCode: code,
    institutionName: inst?.shortName ?? code,
    pluggyItemId,
    freedPluggySlot: batch.freedPluggySlot,
    accountsCount: batch.accounts.length,
    transactionsCount: batch.transactions.length,
    closingBalanceCents: closingBalance.toString(),
    downloadedAt: new Date().toISOString(),
    accounts: batch.accounts.map((a) => ({
      pluggyAccountId: a.pluggyAccountId,
      name: a.name,
      accountType: a.accountType,
      balanceCents: a.balanceCents.toString(),
    })),
    transactions: batch.transactions.map((t) => ({
      pluggyTxId: t.pluggyTxId,
      pluggyAccountId: t.pluggyAccountId,
      txDate: t.txDate,
      amountCents: t.amountCents.toString(),
      descriptionRaw: t.descriptionRaw,
      installmentNum: t.installmentNum,
      installmentTotal: t.installmentTotal,
      rawVaultCompressed: t.rawVaultCompressed,
    })),
  };
}

export async function saveArchivedBankRecord(record: ArchivedBankRecord): Promise<void> {
  const idx = localArchiveMemory.findIndex((r) => r.id === record.id);
  if (idx >= 0) localArchiveMemory[idx] = record;
  else localArchiveMemory.unshift(record);

  const sql = await getArchivePgSql();
  if (!sql) return;

  const jsonPayload = JSON.stringify(record);
  await sql`
    INSERT INTO domus_archive_vault (
      id, member_role, institution_code, institution_name, pluggy_item_id,
      freed_pluggy_slot, accounts_count, transactions_count, closing_balance_cents,
      downloaded_at, payload
    )
    VALUES (
      ${record.id}, ${record.memberRole}, ${record.institutionCode}, ${record.institutionName},
      ${record.pluggyItemId}, ${record.freedPluggySlot}, ${record.accountsCount},
      ${record.transactionsCount}, ${record.closingBalanceCents}::bigint,
      ${record.downloadedAt}::timestamptz, ${jsonPayload}::jsonb
    )
    ON CONFLICT (id)
    DO UPDATE SET
      freed_pluggy_slot = EXCLUDED.freed_pluggy_slot,
      accounts_count = EXCLUDED.accounts_count,
      transactions_count = EXCLUDED.transactions_count,
      closing_balance_cents = EXCLUDED.closing_balance_cents,
      downloaded_at = EXCLUDED.downloaded_at,
      payload = EXCLUDED.payload
  `;
}

export async function listArchivedBankRecords(): Promise<ArchivedBankRecord[]> {
  const sql = await getArchivePgSql();
  if (!sql) return localArchiveMemory;

  const rows = await sql<{ payload: unknown }[]>`
    SELECT payload FROM domus_archive_vault ORDER BY downloaded_at DESC
  `;
  return rows.map((r) =>
    typeof r.payload === "string" ? (JSON.parse(r.payload) as ArchivedBankRecord) : (r.payload as ArchivedBankRecord)
  );
}
