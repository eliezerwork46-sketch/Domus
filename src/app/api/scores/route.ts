import { NextResponse, type NextRequest } from "next/server";
import type { MemberRole } from "../../../core/institutions";
import { recordMonthlyThreeScores } from "../../../server/state/runtime-store";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    cycleId?: string;
    memberRole?: MemberRole;
    serasa?: number;
    spc?: number;
    positivo?: number;
  };

  if (
    !body.cycleId ||
    (body.memberRole !== "tony" && body.memberRole !== "loli") ||
    typeof body.serasa !== "number" ||
    typeof body.spc !== "number" ||
    typeof body.positivo !== "number"
  ) {
    return NextResponse.json({ error: "Parámetros de Score CPF inválidos" }, { status: 400 });
  }

  recordMonthlyThreeScores({
    cycleId: body.cycleId,
    memberRole: body.memberRole,
    serasa: body.serasa,
    spc: body.spc,
    positivo: body.positivo,
  });

  return NextResponse.json({ ok: true });
}
