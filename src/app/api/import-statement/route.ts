import { NextResponse, type NextRequest } from "next/server";
import type { MemberRole } from "../../../core/institutions";
import { assertAllowedInstitutionForMember } from "../../../server/connectors/pluggy-client";
import {
  ensureDatasetLoaded,
  ingestHistoricalStatementFile,
  persistDataset,
} from "../../../server/state/runtime-store";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    memberRole?: MemberRole;
    institutionCode?: "NU" | "BB" | "SAN" | "CAIXA" | "INTER" | "BEMOL" | "STONE";
    format?: "OFX" | "CSV";
    content?: string;
  };

  if (!body.memberRole || !body.institutionCode || !body.format || !body.content) {
    return NextResponse.json({ error: "Faltan datos del archivo a importar" }, { status: 400 });
  }

  try {
    await ensureDatasetLoaded();
    assertAllowedInstitutionForMember(body.memberRole, body.institutionCode);
    const summary = ingestHistoricalStatementFile({
      format: body.format,
      content: body.content,
      institutionCode: body.institutionCode,
      memberRole: body.memberRole,
    });
    await persistDataset();
    return NextResponse.json({ ok: true, ...summary });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al importar extracto" },
      { status: 400 }
    );
  }
}
