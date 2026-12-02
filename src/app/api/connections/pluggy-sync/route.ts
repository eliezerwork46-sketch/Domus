import { NextResponse } from "next/server";
import type { MemberRole } from "../../../../core/institutions";
import { MeuPluggyConnector } from "../../../../server/connectors/pluggy-client";
import {
  ensureDatasetLoaded,
  ingestPluggySyncBatch,
  persistDataset,
} from "../../../../server/state/runtime-store";

export async function POST(request: Request) {
  const clientId = (process.env.PLUGGY_CLIENT_ID ?? process.env.CLIENT_ID)?.trim();
  const clientSecret = (process.env.PLUGGY_CLIENT_SECRET ?? process.env.CLIENT_SECRET)?.trim();

  if (!clientId || !clientSecret) {
    return NextResponse.json(
      { error: "Credenciales de Pluggy no configuradas en el servidor." },
      { status: 500 }
    );
  }

  const body = (await request.json()) as {
    itemId?: string;
    memberRole?: MemberRole;
    institutionCode?: "NU" | "BB" | "SAN" | "CAIXA" | "INTER" | "BEMOL" | "STONE";
  };

  if (!body.itemId?.trim() || !body.institutionCode || !body.memberRole) {
    return NextResponse.json(
      { error: "Faltan itemId, memberRole o institutionCode." },
      { status: 400 }
    );
  }

  try {
    await ensureDatasetLoaded();
    const connector = new MeuPluggyConnector();
    const apiKey = await connector.authenticate(clientId, clientSecret);
    const batch = await connector.syncActiveItemIncremental({
      apiKey,
      pluggyItemId: body.itemId.trim(),
      institutionCode: body.institutionCode,
      memberRole: body.memberRole,
      lastSyncedAt: null,
    });

    const summary = ingestPluggySyncBatch(batch);
    await persistDataset();
    return NextResponse.json({
      ok: true,
      institutionCode: batch.institutionCode,
      memberRole: batch.memberRole,
      ...summary,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al sincronizar el ítem de Pluggy." },
      { status: 502 }
    );
  }
}
