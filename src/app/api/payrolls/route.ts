import { NextResponse, type NextRequest } from "next/server";
import type { MemberRole } from "../../../core/institutions";
import type { IncomeMode } from "../../../core/reconciler";
import { assertAllowedInstitutionForMember } from "../../../server/connectors/pluggy-client";
import {
  deletePayrollRule,
  ensureDatasetLoaded,
  getSnapshotForRequest,
  persistDataset,
  upsertPayrollRuleAndCycleAmount,
} from "../../../server/state/runtime-store";

export async function GET() {
  await ensureDatasetLoaded();
  const snap = getSnapshotForRequest("hogar", "ciclo");
  return NextResponse.json({ items: snap.pulse.payrollItems });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    id?: string;
    memberRole?: MemberRole;
    institutionCode?: "NU" | "BB" | "SAN" | "CAIXA" | "INTER" | "BEMOL" | "STONE";
    label?: string;
    pattern?: string;
    expectedReais?: number | string;
    creditedThisCycleReais?: number | string | null;
    incomeMode?: IncomeMode;
    isActive?: boolean;
  };

  if (!body.memberRole || !body.institutionCode || !body.label || body.expectedReais === undefined) {
    return NextResponse.json({ error: "Faltan campos de la fuente de ingreso" }, { status: 400 });
  }

  try {
    await ensureDatasetLoaded();
    assertAllowedInstitutionForMember(body.memberRole, body.institutionCode);
    const saved = upsertPayrollRuleAndCycleAmount({
      id: body.id,
      memberRole: body.memberRole,
      institutionCode: body.institutionCode,
      label: body.label,
      pattern: body.pattern,
      expectedReais: body.expectedReais,
      creditedThisCycleReais: body.creditedThisCycleReais,
      incomeMode: body.incomeMode,
      isActive: body.isActive,
    });
    await persistDataset();
    return NextResponse.json({
      ok: true,
      rule: { ...saved, expectedCents: saved.expectedCents.toString() },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al guardar ingreso" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Falta id de nómina a eliminar" }, { status: 400 });
  }
  await ensureDatasetLoaded();
  deletePayrollRule(id, true);
  await persistDataset();
  return NextResponse.json({ ok: true });
}
