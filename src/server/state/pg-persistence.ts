import type { DomusDataset } from "../../core/demo-dataset";

const STATE_ROW_ID = "domus-family-vault-v1";

type PostgresSql = ReturnType<typeof import("postgres")>;
let cachedSql: PostgresSql | null = null;
let schemaBootstrapped = false;

async function getPgSql(): Promise<PostgresSql | null> {
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (!dbUrl) return null;

  if (!cachedSql) {
    const pgMod = await import("postgres");
    const postgres = pgMod.default ?? (pgMod as unknown as typeof pgMod.default);
    cachedSql = postgres(dbUrl, { prepare: false, max: 3 });
  }

  if (!schemaBootstrapped) {
    await cachedSql`
      CREATE TABLE IF NOT EXISTS domus_vault_state (
        id TEXT PRIMARY KEY,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `;

    // Asegura que Tony y Loli existan en household_members para RLS
    const tonyEmail = process.env.ALLOWED_EMAIL_TONY?.trim().toLowerCase();
    const loliEmail = process.env.ALLOWED_EMAIL_LOLI?.trim().toLowerCase();
    if (tonyEmail) {
      await cachedSql`
        INSERT INTO household_members (email, display_name, role)
        VALUES (${tonyEmail}, 'Tony', 'tony')
        ON CONFLICT (email) DO NOTHING
      `;
    }
    if (loliEmail) {
      await cachedSql`
        INSERT INTO household_members (email, display_name, role)
        VALUES (${loliEmail}, 'Loli', 'loli')
        ON CONFLICT (email) DO NOTHING
      `;
    }

    schemaBootstrapped = true;
  }

  return cachedSql;
}

export function serializeDatasetToJson(ds: DomusDataset): string {
  return JSON.stringify(
    {
      ...ds,
      familyMemberHmacs: Array.from(ds.familyMemberHmacs),
    },
    (_key, value) => (typeof value === "bigint" ? { __bigint: value.toString() } : value)
  );
}

export function deserializeDatasetFromJson(raw: unknown): DomusDataset {
  const jsonStr = typeof raw === "string" ? raw : JSON.stringify(raw);
  const parsed = JSON.parse(jsonStr, (_key, value) => {
    if (value && typeof value === "object" && "__bigint" in value && typeof value.__bigint === "string") {
      return BigInt(value.__bigint);
    }
    return value;
  }) as Omit<DomusDataset, "familyMemberHmacs"> & { familyMemberHmacs?: string[] };

  return {
    ...parsed,
    familyMemberHmacs: new Set<string>(Array.isArray(parsed.familyMemberHmacs) ? parsed.familyMemberHmacs : []),
  };
}

export async function loadPersistedDatasetFromPg(): Promise<DomusDataset | null> {
  const sql = await getPgSql();
  if (!sql) return null;

  const rows = await sql<{ payload: unknown }[]>`
    SELECT payload FROM domus_vault_state WHERE id = ${STATE_ROW_ID} LIMIT 1
  `;
  if (rows.length === 0 || !rows[0]) return null;
  return deserializeDatasetFromJson(rows[0].payload);
}

export async function savePersistedDatasetToPg(ds: DomusDataset): Promise<void> {
  const sql = await getPgSql();
  if (!sql) return;

  const jsonPayload = serializeDatasetToJson(ds);
  await sql`
    INSERT INTO domus_vault_state (id, payload, updated_at)
    VALUES (${STATE_ROW_ID}, ${jsonPayload}::jsonb, now())
    ON CONFLICT (id)
    DO UPDATE SET payload = EXCLUDED.payload, updated_at = now()
  `;
}
