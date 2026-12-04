import { NextResponse } from "next/server";
import { ensureDatasetLoaded, getSnapshotForRequest } from "../../../server/state/runtime-store";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDatasetLoaded();
  const snap = getSnapshotForRequest("hogar", "anual");
  return NextResponse.json(snap.irpf);
}
