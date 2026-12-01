/**
 * Importador Universal OFX y CSV Bancario Brasileño con Deduplicación SHA-256:
 * Ideal como respaldo de archivo histórico para cuentas cerradas o antiguas
 * (Caixa, Banco Inter, Conta Bemol, Stone / TON, Nubank, BB, Santander).
 */

import { createHash } from "node:crypto";
import { resolveActiveCycleForDate } from "../../core/calendar-clt";
import type { MemberRole } from "../../core/institutions";
import { brlToCents } from "../../core/money";
import { compressRawPayload } from "../crypto/vault-crypto";

export interface ImportedStatementTx {
  externalId: string; // Huella determinista SHA-256 contra duplicados
  memberRole: MemberRole;
  institutionCode: "NU" | "BB" | "SAN" | "CAIXA" | "INTER" | "BEMOL" | "STONE";
  txDate: string;     // ISO "YYYY-MM-DD"
  cycleId: string;    // Ciclo del 5º día útil correspondiente
  amountCents: bigint;
  descriptionRaw: string;
  sourceFormat: "IMPORT_OFX" | "IMPORT_CSV";
  rawVaultCompressed: string;
}

function buildDeterministicTxHash(
  institutionCode: string,
  memberRole: string,
  txDate: string,
  amountCents: bigint,
  fitIdOrMemo: string
): string {
  const digest = createHash("sha256")
    .update(`${institutionCode}|${memberRole}|${txDate}|${amountCents.toString()}|${fitIdOrMemo.trim()}`)
    .digest("hex")
    .slice(0, 28);
  return `imp_${institutionCode.toLowerCase()}_${digest}`;
}

function normalizeAnyDateToIso(rawDate: string): string {
  const clean = rawDate.trim();
  // Formato OFX: YYYYMMDDHHMMSS o YYYYMMDD
  const ofxMatch = /^(\d{4})(\d{2})(\d{2})/.exec(clean);
  if (ofxMatch && !clean.includes("-") && !clean.includes("/")) {
    return `${ofxMatch[1]}-${ofxMatch[2]}-${ofxMatch[3]}`;
  }
  // Formato BR: DD/MM/YYYY
  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(clean);
  if (brMatch) {
    return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  }
  // Formato ISO: YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(clean);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  }
  throw new Error(`Fecha de extracto no reconocida: ${rawDate}`);
}

function extractOfxTag(block: string, tag: string): string | null {
  const xmlRegex = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "i");
  const xmlHit = xmlRegex.exec(block);
  if (xmlHit?.[1]) return xmlHit[1].trim();

  const sgmlRegex = new RegExp(`<${tag}>([^<\\r\\n]+)`, "i");
  const sgmlHit = sgmlRegex.exec(block);
  return sgmlHit?.[1]?.trim() ?? null;
}

/** Parsea archivos OFX 1.x (SGML) y OFX 2.x (XML) emitidos por bancos brasileños. */
export function parseOfxStatement(params: {
  ofxContent: string;
  institutionCode: ImportedStatementTx["institutionCode"];
  memberRole: MemberRole;
}): ImportedStatementTx[] {
  const blocks = params.ofxContent.split(/<STMTTRN>/i).slice(1);
  const results: ImportedStatementTx[] = [];

  for (const rawBlock of blocks) {
    const endIdx = rawBlock.search(/<\/STMTTRN>/i);
    const block = endIdx >= 0 ? rawBlock.slice(0, endIdx) : rawBlock;

    const dtPosted = extractOfxTag(block, "DTPOSTED");
    const trnAmt = extractOfxTag(block, "TRNAMT");
    const fitId = extractOfxTag(block, "FITID");
    const memo = extractOfxTag(block, "MEMO") ?? extractOfxTag(block, "NAME") ?? "MOVIMENTO OFX";

    if (!dtPosted || !trnAmt) continue;

    const txDate = normalizeAnyDateToIso(dtPosted);
    const amountCents = brlToCents(trnAmt);
    const cycleId = resolveActiveCycleForDate(txDate).cycleId;
    const externalId = buildDeterministicTxHash(
      params.institutionCode,
      params.memberRole,
      txDate,
      amountCents,
      fitId ?? memo
    );

    results.push({
      externalId,
      memberRole: params.memberRole,
      institutionCode: params.institutionCode,
      txDate,
      cycleId,
      amountCents,
      descriptionRaw: memo.replace(/\s+/g, " ").trim(),
      sourceFormat: "IMPORT_OFX",
      rawVaultCompressed: compressRawPayload({ dtPosted, trnAmt, fitId, memo }),
    });
  }

  return results;
}

/**
 * Parsea archivos CSV de extractos brasileños (separador `;` o `,`, fechas DD/MM/YYYY o YYYY-MM-DD,
 * montos en formato `-1.234,56` o `-1234.56`).
 */
export function parseCsvStatement(params: {
  csvContent: string;
  institutionCode: ImportedStatementTx["institutionCode"];
  memberRole: MemberRole;
}): ImportedStatementTx[] {
  const lines = params.csvContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) return [];

  const headerLine = lines[0]!;
  const delimiter = headerLine.includes(";") ? ";" : ",";
  const headers = headerLine
    .split(delimiter)
    .map((h) => h.replace(/^"|"$/g, "").trim().toLowerCase());

  const dateCol = headers.findIndex((h) =>
    ["data", "date", "dt_lancamento", "data lançamento", "data lancamento"].some((k) => h.includes(k))
  );
  const descCol = headers.findIndex((h) =>
    ["descri", "historico", "histórico", "titulo", "título", "estabelecimento", "memo"].some((k) =>
      h.includes(k)
    )
  );
  const amtCol = headers.findIndex((h) =>
    ["valor", "amount", "quantia", "montante"].some((k) => h.includes(k))
  );
  const idCol = headers.findIndex((h) => ["identificador", "id", "fitid", "documento"].includes(h));

  if (dateCol < 0 || amtCol < 0) {
    throw new Error("Encabezados CSV no reconocidos: se esperan columnas de fecha (Data) y monto (Valor).");
  }

  const results: ImportedStatementTx[] = [];

  for (let idx = 1; idx < lines.length; idx++) {
    const cols = lines[idx]!.split(delimiter).map((c) => c.replace(/^"|"$/g, "").trim());
    const rawDate = cols[dateCol];
    const rawAmt = cols[amtCol];
    if (!rawDate || !rawAmt) continue;

    const txDate = normalizeAnyDateToIso(rawDate);
    const amountCents = brlToCents(rawAmt);
    const desc = (descCol >= 0 ? cols[descCol] : "MOVIMENTO CSV") || "MOVIMENTO CSV";
    const rowId = (idCol >= 0 ? cols[idCol] : undefined) || `${idx}:${desc}`;
    const cycleId = resolveActiveCycleForDate(txDate).cycleId;

    const externalId = buildDeterministicTxHash(
      params.institutionCode,
      params.memberRole,
      txDate,
      amountCents,
      rowId
    );

    results.push({
      externalId,
      memberRole: params.memberRole,
      institutionCode: params.institutionCode,
      txDate,
      cycleId,
      amountCents,
      descriptionRaw: desc.replace(/\s+/g, " ").trim(),
      sourceFormat: "IMPORT_CSV",
      rawVaultCompressed: compressRawPayload({ line: idx, rawDate, rawAmt, desc }),
    });
  }

  return results;
}
