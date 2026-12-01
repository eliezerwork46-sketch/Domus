/**
 * Bóveda de Custodia Patrimonial 3-2-1 a 10+ Años (Soberanía de Datos R$ 0):
 * - Copia 1: PostgreSQL en la nube (Supabase São Paulo) con raw_open_finance_vault + irpf_annual_snapshots.
 * - Copia 2: Respaldo automático mensual en Google Drive privado (carpeta Domus_Vault/, scope drive.file).
 * - Copia 3: Descarga local abierta en formato dual:
 *     a) CSV anual legible en Excel/LibreOffice sin depender de Domus.
 *     b) Volcado SQLite portable completo (domus_completo.sqlite / .sql) con bancos activos y archivados.
 */

import type { DomusDataset } from "../../core/demo-dataset";
import { generateIrpfAnnualReport } from "../../core/irpf-engine";
import { centsToParts } from "../../core/money";

export interface VaultExportBundle {
  generatedIso: string;
  transactionsCsv: string;
  wealthAndBanksCsv: string;
  irpfAnnualCsv: string;
  portableSqliteDumpSql: string;
}

function csvEscape(val: string | number | boolean | null | undefined): string {
  const str = val === null || val === undefined ? "" : String(val);
  if (/[",;\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function sqlEscape(val: string | null | undefined): string {
  if (val === null || val === undefined) return "NULL";
  return `'${val.replace(/'/g, "''")}'`;
}

export function buildVaultExportBundle(dataset: DomusDataset, taxYear = 2026): VaultExportBundle {
  const generatedIso = new Date().toISOString();

  // 1. CSV Universal de Transacciones (Activos + Archivados: Caixa, Inter, Conta Bemol, Stone/TON, Nubank, BB, Santander)
  const txHeader = [
    "id",
    "fecha",
    "ciclo_5_dia_util",
    "titular",
    "banco_codigo",
    "descripcion_limpia",
    "categoria",
    "monto_centavos",
    "monto_brl",
    "es_tarjeta",
    "cuota",
  ].join(",");

  const txLines = dataset.transactions.map((tx) => {
    const cuota = tx.installmentNum && tx.installmentTotal ? `${tx.installmentNum}/${tx.installmentTotal}` : "";
    return [
      csvEscape(tx.id),
      csvEscape(tx.txDate),
      csvEscape(tx.cycleId),
      csvEscape(tx.memberRole),
      csvEscape(tx.institutionCode),
      csvEscape(tx.descriptionClean),
      csvEscape(tx.categorySlug),
      csvEscape(tx.amountCents.toString()),
      csvEscape((Number(tx.amountCents) / 100).toFixed(2)),
      csvEscape(tx.isCreditCardTx ? "SI" : "NO"),
      csvEscape(cuota),
    ].join(",");
  });

  const transactionsCsv = "\uFEFF" + [txHeader, ...txLines].join("\n");

  const wealthHeader = [
    "tipo_registro",
    "titular",
    "institucion",
    "cnpj",
    "nombre_posicion",
    "indexador",
    "saldo_neto_brl",
  ].join(",");

  const connRows = dataset.connections.map((c) =>
    [
      "CUENTA_BANCARIA",
      c.memberRole,
      c.shortName,
      c.cnpj,
      `Cuenta ${c.shortName}`,
      "LIQUIDEZ",
      (Number(c.checkingBalanceCents) / 100).toFixed(2),
    ]
      .map(csvEscape)
      .join(",")
  );

  const invRows = dataset.investments.map((inv) =>
    [
      "INVERSION",
      inv.memberRole,
      inv.institutionCode,
      "",
      inv.name,
      inv.indexer,
      (Number(inv.netCents) / 100).toFixed(2),
    ]
      .map(csvEscape)
      .join(",")
  );

  const wealthAndBanksCsv = "\uFEFF" + [wealthHeader, ...connRows, ...invRows].join("\n");

  // 3. CSV Fiscal Auxiliar IRPF Brasil (31/12)
  const irpfTony = generateIrpfAnnualReport(taxYear, "tony", dataset.irpfPositions, dataset.irpfDeductibles);
  const irpfLoli = generateIrpfAnnualReport(taxYear, "loli", dataset.irpfPositions, dataset.irpfDeductibles);
  const irpfHeader = [
    "ano_calendario",
    "titular",
    "ficha_receita",
    "grupo",
    "codigo",
    "cnpj_fonte",
    "discriminacao",
    "valor_31_12_anterior_brl",
    "valor_31_12_atual_brl",
  ].join(",");

  const irpfLines: string[] = [];
  for (const rep of [irpfTony, irpfLoli]) {
    for (const row of rep.bensEDireitos) {
      irpfLines.push(
        [
          rep.taxYear,
          rep.memberRole,
          "BENS_E_DIREITOS",
          row.grupo,
          row.codigo,
          row.cnpjFonte,
          row.discriminacaoSugerida,
          centsToParts(row.situacao3112AnteriorCents).full,
          centsToParts(row.situacao3112AtualCents).full,
        ]
          .map(csvEscape)
          .join(",")
      );
    }
  }
  const irpfAnnualCsv = "\uFEFF" + [irpfHeader, ...irpfLines].join("\n");

  // 4. Volcado SQLite Portable Autónomo (10+ años sin servidor)
  const sqlChunks: string[] = [
    "-- DOMUS PORTABLE VAULT DUMP (SQLite 3 Compatible)",
    `-- Generado: ${generatedIso}`,
    "BEGIN TRANSACTION;",
    "CREATE TABLE IF NOT EXISTS connections (id TEXT PRIMARY KEY, member_role TEXT, institution_code TEXT, short_name TEXT, cnpj TEXT, priority_rank INTEGER, lifecycle_status TEXT, checking_balance_cents INTEGER);",
    "CREATE TABLE IF NOT EXISTS transactions (id TEXT PRIMARY KEY, cycle_id TEXT, tx_date TEXT, member_role TEXT, institution_code TEXT, description_clean TEXT, category_slug TEXT, amount_cents INTEGER, is_credit_card INTEGER);",
    "CREATE TABLE IF NOT EXISTS investments (id TEXT PRIMARY KEY, member_role TEXT, institution_code TEXT, name TEXT, asset_class TEXT, net_cents INTEGER, indexer TEXT, cdi_eq_bps INTEGER);",
    "CREATE TABLE IF NOT EXISTS credit_scores (cycle_id TEXT, member_role TEXT, serasa INTEGER, spc INTEGER, positivo INTEGER, PRIMARY KEY (cycle_id, member_role));",
  ];

  for (const c of dataset.connections) {
    sqlChunks.push(
      `INSERT OR REPLACE INTO connections VALUES (${sqlEscape(c.id)}, ${sqlEscape(c.memberRole)}, ${sqlEscape(c.institutionCode)}, ${sqlEscape(c.shortName)}, ${sqlEscape(c.cnpj)}, ${c.priorityRank}, 'ACTIVE', ${c.checkingBalanceCents.toString()});`
    );
  }
  for (const t of dataset.transactions) {
    sqlChunks.push(
      `INSERT OR REPLACE INTO transactions VALUES (${sqlEscape(t.id)}, ${sqlEscape(t.cycleId)}, ${sqlEscape(t.txDate)}, ${sqlEscape(t.memberRole)}, ${sqlEscape(t.institutionCode)}, ${sqlEscape(t.descriptionClean)}, ${sqlEscape(t.categorySlug)}, ${t.amountCents.toString()}, ${t.isCreditCardTx ? 1 : 0});`
    );
  }
  for (const inv of dataset.investments) {
    sqlChunks.push(
      `INSERT OR REPLACE INTO investments VALUES (${sqlEscape(inv.id)}, ${sqlEscape(inv.memberRole)}, ${sqlEscape(inv.institutionCode)}, ${sqlEscape(inv.name)}, ${sqlEscape(inv.assetClass)}, ${inv.netCents.toString()}, ${sqlEscape(inv.indexer)}, ${inv.cdiEquivalentBps});`
    );
  }
  for (const sc of dataset.scoreHistory) {
    sqlChunks.push(
      `INSERT OR REPLACE INTO credit_scores VALUES (${sqlEscape(sc.cycleId)}, ${sqlEscape(sc.memberRole)}, ${sc.serasa}, ${sc.spc}, ${sc.positivo});`
    );
  }
  sqlChunks.push("COMMIT;");

  return {
    generatedIso,
    transactionsCsv,
    wealthAndBanksCsv,
    irpfAnnualCsv,
    portableSqliteDumpSql: sqlChunks.join("\n"),
  };
}

/**
 * Sube un archivo de respaldo a la carpeta privada `Domus_Vault/` en Google Drive
 * utilizando exclusivamente el permiso mínimo `https://www.googleapis.com/auth/drive.file`.
 */
export async function uploadBackupToGoogleDriveVault(params: {
  oauthAccessToken: string;
  fileName: string;
  mimeType: string;
  contentUtf8: string;
  folderId?: string;
  fetchImpl?: typeof fetch;
}): Promise<{ fileId: string; name: string }> {
  const fetchFn = params.fetchImpl ?? fetch;
  const boundary = "domus_vault_multipart_boundary_9281";
  const metadata = {
    name: params.fileName,
    ...(params.folderId ? { parents: [params.folderId] } : {}),
  };

  const multipartBody = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    JSON.stringify(metadata),
    `--${boundary}`,
    `Content-Type: ${params.mimeType}`,
    "",
    params.contentUtf8,
    `--${boundary}--`,
  ].join("\r\n");

  const res = await fetchFn(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.oauthAccessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (!res.ok) {
    throw new Error(`Error al subir respaldo a Google Drive Domus_Vault (HTTP ${res.status})`);
  }

  const created = (await res.json()) as { id: string; name: string };
  return { fileId: created.id, name: created.name };
}
