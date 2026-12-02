import { NextResponse, type NextRequest } from "next/server";
import {
  ensureDatasetLoaded,
  getRuntimeDataset,
  persistDataset,
  upsertPixMemoryRule,
} from "../../../server/state/runtime-store";

export async function GET() {
  await ensureDatasetLoaded();
  return NextResponse.json({ rules: getRuntimeDataset().pixRules });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    counterpartyHmac?: string;
    displayAlias?: string;
    maskedDoc?: string;
    categorySlug?: string;
    flowKind?: "FIXED_EXPENSE" | "VARIABLE_EXPENSE" | "INTERNAL_TRANSFER";
  };

  if (!body.counterpartyHmac || !body.displayAlias || !body.categorySlug) {
    return NextResponse.json({ error: "Datos incompletos para regla PIX" }, { status: 400 });
  }

  await ensureDatasetLoaded();
  const saved = upsertPixMemoryRule({
    counterpartyHmac: body.counterpartyHmac,
    displayAlias: body.displayAlias,
    maskedDoc: body.maskedDoc ?? "***.***.***-**",
    categorySlug: body.categorySlug,
    flowKind: body.flowKind ?? "VARIABLE_EXPENSE",
  });
  await persistDataset();

  return NextResponse.json({ ok: true, rule: saved });
}
