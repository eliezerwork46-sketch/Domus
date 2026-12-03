import { NextResponse } from "next/server";
import type { MemberRole } from "../../../../core/institutions";
import { MeuPluggyConnector } from "../../../../server/connectors/pluggy-client";
import {
  buildArchivedBankRecord,
  listArchivedBankRecords,
  saveArchivedBankRecord,
} from "../../../../server/state/archive-store";
import {
  ensureDatasetLoaded,
  ingestPluggySyncBatch,
  persistDataset,
} from "../../../../server/state/runtime-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const records = await listArchivedBankRecords();
    const hasEnvCredentials = Boolean(
      process.env.PLUGGY_ARCHIVE_CLIENT_ID?.trim() &&
        process.env.PLUGGY_ARCHIVE_CLIENT_SECRET?.trim()
    );
    return NextResponse.json({ records, hasEnvCredentials });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error leyendo el archivo histórico." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    itemId?: string;
    memberRole?: MemberRole;
    institutionCode?: "CAIXA" | "INTER" | "BEMOL" | "STONE";
    archiveClientId?: string;
    archiveClientSecret?: string;
    freeSlotAfterDownload?: boolean;
  };

  const clientId =
    body.archiveClientId?.trim() || process.env.PLUGGY_ARCHIVE_CLIENT_ID?.trim();
  const clientSecret =
    body.archiveClientSecret?.trim() || process.env.PLUGGY_ARCHIVE_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    return NextResponse.json(
      {
        error:
          "Faltan Client ID y Client Secret de la segunda cuenta de Pluggy (Archivo).",
      },
      { status: 400 }
    );
  }

  if (!body.itemId?.trim() || !body.memberRole || !body.institutionCode) {
    return NextResponse.json(
      { error: "Faltan itemId, titular o banco antiguo." },
      { status: 400 }
    );
  }

  try {
    await ensureDatasetLoaded();
    const connector = new MeuPluggyConnector();
    const apiKey = await connector.authenticate(clientId, clientSecret);

    const batch = await connector.importAndArchiveHistoricalBank({
      apiKey,
      pluggyItemId: body.itemId.trim(),
      institutionCode: body.institutionCode,
      memberRole: body.memberRole,
      deleteFromPluggyAfterImport: body.freeSlotAfterDownload !== false,
    });

    const archiveRecord = buildArchivedBankRecord(batch, body.itemId.trim());
    await saveArchivedBankRecord(archiveRecord);

    const summary = ingestPluggySyncBatch(batch);
    await persistDataset();

    return NextResponse.json({
      ok: true,
      record: archiveRecord,
      freedPluggySlot: batch.freedPluggySlot,
      ...summary,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error descargando el historial desde Pluggy Archivo.",
      },
      { status: 502 }
    );
  }
}
