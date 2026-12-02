import { NextResponse, type NextRequest } from "next/server";
import type { MemberRole } from "../../../core/institutions";
import type { FlowKind } from "../../../core/reconciler";
import { assertAllowedInstitutionForMember } from "../../../server/connectors/pluggy-client";
import {
  createManualTransaction,
  deleteTransactionById,
  ensureDatasetLoaded,
  persistDataset,
} from "../../../server/state/runtime-store";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    txDate?: string;
    memberRole?: MemberRole;
    institutionCode?: "NU" | "BB" | "SAN" | "CAIXA" | "INTER" | "BEMOL" | "STONE";
    description?: string;
    categorySlug?: string;
    amountReais?: number | string;
    flowKind?: FlowKind;
  };

  if (
    !body.memberRole ||
    !body.institutionCode ||
    !body.description ||
    body.amountReais === undefined ||
    !body.flowKind
  ) {
    return NextResponse.json({ error: "Datos del movimiento incompletos" }, { status: 400 });
  }

  try {
    await ensureDatasetLoaded();
    assertAllowedInstitutionForMember(body.memberRole, body.institutionCode);
    createManualTransaction({
      txDate: body.txDate,
      memberRole: body.memberRole,
      institutionCode: body.institutionCode,
      description: body.description,
      categorySlug: body.categorySlug ?? "servicios",
      amountReais: body.amountReais,
      flowKind: body.flowKind,
    });
    await persistDataset();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al registrar movimiento" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Falta id de movimiento" }, { status: 400 });
  }
  await ensureDatasetLoaded();
  deleteTransactionById(id);
  await persistDataset();
  return NextResponse.json({ ok: true });
}
