#!/usr/bin/env node
/**
 * Script independiente de Domus para descargar y archivar bancos antiguos
 * (Caixa, Inter, Conta Bemol, Stone / TON) usando la 2ª cuenta de Pluggy.
 *
 * Uso:
 *   PLUGGY_ARCHIVE_CLIENT_ID="..." PLUGGY_ARCHIVE_CLIENT_SECRET="..." \
 *   node scripts/archive_old_banks.mjs --item <ITEM_ID> --bank CAIXA --role tony [--free-slot]
 */

import fs from "node:fs";
import path from "node:path";

const BASE = "https://api.pluggy.ai";
const FROM_DATE = "2026-02-01";

function argVal(flag) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && idx + 1 < process.argv.length ? process.argv[idx + 1] : null;
}

async function main() {
  const clientId = process.env.PLUGGY_ARCHIVE_CLIENT_ID?.trim();
  const clientSecret = process.env.PLUGGY_ARCHIVE_CLIENT_SECRET?.trim();
  const itemId = argVal("--item");
  const bank = (argVal("--bank") || "CAIXA").toUpperCase();
  const role = (argVal("--role") || "tony").toLowerCase();
  const freeSlot = process.argv.includes("--free-slot");

  if (!clientId || !clientSecret || !itemId) {
    console.error(
      "Uso: PLUGGY_ARCHIVE_CLIENT_ID=... PLUGGY_ARCHIVE_CLIENT_SECRET=... node scripts/archive_old_banks.mjs --item <ITEM_ID> --bank CAIXA --role tony [--free-slot]"
    );
    process.exit(1);
  }

  const authRes = await fetch(`${BASE}/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId, clientSecret }),
  });
  if (!authRes.ok) throw new Error(`Auth Pluggy fallo: HTTP ${authRes.status}`);
  const { apiKey } = await authRes.json();

  const accRes = await fetch(`${BASE}/accounts?itemId=${encodeURIComponent(itemId)}`, {
    headers: { "X-API-KEY": apiKey },
  });
  if (!accRes.ok) throw new Error(`GET /accounts fallo: HTTP ${accRes.status}`);
  const { results: accounts } = await accRes.json();

  const allTxs = [];
  for (const acc of accounts) {
    let page = 1;
    let totalPages = 1;
    while (page <= totalPages) {
      const txRes = await fetch(
        `${BASE}/transactions?accountId=${encodeURIComponent(acc.id)}&from=${FROM_DATE}&pageSize=500&page=${page}`,
        { headers: { "X-API-KEY": apiKey } }
      );
      if (!txRes.ok) throw new Error(`GET /transactions fallo: HTTP ${txRes.status}`);
      const data = await txRes.json();
      allTxs.push(...data.results);
      totalPages = data.totalPages || 1;
      page += 1;
    }
  }

  const outDir = path.resolve(process.cwd(), "data", "archive_export");
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 10);
  const baseName = `${role}_${bank.toLowerCase()}_${stamp}`;

  fs.writeFileSync(
    path.join(outDir, `${baseName}.json`),
    JSON.stringify({ bank, role, itemId, downloadedAt: new Date().toISOString(), accounts, transactions: allTxs }, null, 2)
  );

  const csvRows = ["fecha,cuenta_id,descripcion,monto_brl"];
  for (const t of allTxs) {
    const desc = String(t.descriptionRaw || t.description || "").replace(/"/g, '""');
    csvRows.push(`${String(t.date).slice(0, 10)},${t.accountId},"${desc}",${t.amount}`);
  }
  fs.writeFileSync(path.join(outDir, `${baseName}.csv`), "\ufeff" + csvRows.join("\n"));

  if (freeSlot) {
    const delRes = await fetch(`${BASE}/items/${encodeURIComponent(itemId)}`, {
      method: "DELETE",
      headers: { "X-API-KEY": apiKey },
    });
    console.log(`Cupo liberado en Pluggy: ${delRes.ok}`);
  }

  console.log(`Archivado ${bank} (${role}): ${accounts.length} cuentas, ${allTxs.length} movimientos en data/archive_export/${baseName}.{json,csv}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
