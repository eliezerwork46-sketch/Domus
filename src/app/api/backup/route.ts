import { NextResponse, type NextRequest } from "next/server";
import { ensureDatasetLoaded, getRuntimeDataset } from "../../../server/state/runtime-store";
import {
  buildVaultExportBundle,
  uploadBackupToGoogleDriveVault,
} from "../../../server/vault/long-term-backup";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await ensureDatasetLoaded();
  const format = req.nextUrl.searchParams.get("format") ?? "csv_tx";
  const bundle = buildVaultExportBundle(getRuntimeDataset(), 2026);

  if (format === "csv_irpf") {
    return new NextResponse(bundle.irpfAnnualCsv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="domus_irpf_2026.csv"',
      },
    });
  }

  if (format === "csv_wealth") {
    return new NextResponse(bundle.wealthAndBanksCsv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="domus_patrimonio_2026.csv"',
      },
    });
  }

  if (format === "sqlite_sql") {
    return new NextResponse(bundle.portableSqliteDumpSql, {
      headers: {
        "Content-Type": "application/sql; charset=utf-8",
        "Content-Disposition": 'attachment; filename="domus_completo_portable.sqlite.sql"',
      },
    });
  }

  return new NextResponse(bundle.transactionsCsv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="domus_transacciones_2026.csv"',
    },
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as { oauthAccessToken?: string; folderId?: string };
  if (!body.oauthAccessToken) {
    return NextResponse.json({ error: "Falta token OAuth de Google Drive (drive.file)" }, { status: 400 });
  }

  const bundle = buildVaultExportBundle(getRuntimeDataset(), 2026);
  const uploaded = await uploadBackupToGoogleDriveVault({
    oauthAccessToken: body.oauthAccessToken,
    folderId: body.folderId,
    fileName: `domus_vault_${new Date().toISOString().slice(0, 10)}.sqlite.sql`,
    mimeType: "application/sql",
    contentUtf8: bundle.portableSqliteDumpSql,
  });

  return NextResponse.json({ ok: true, uploaded });
}
