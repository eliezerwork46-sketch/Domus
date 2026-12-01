import { NextResponse, type NextRequest } from "next/server";
import { renameTransactionAndRemember } from "../../../server/state/runtime-store";

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    txId?: string;
    newDescription?: string;
    categorySlug?: string;
    rememberRule?: boolean;
  };

  if (!body.txId || !body.newDescription) {
    return NextResponse.json({ error: "Faltan txId o newDescription" }, { status: 400 });
  }

  renameTransactionAndRemember({
    txId: body.txId,
    newDescription: body.newDescription,
    categorySlug: body.categorySlug,
    rememberRule: body.rememberRule,
  });

  return NextResponse.json({ ok: true });
}
