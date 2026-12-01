import { NextResponse } from "next/server";
import { getSnapshotForRequest } from "../../../server/state/runtime-store";

export async function GET() {
  const snap = getSnapshotForRequest("hogar", "anual");
  return NextResponse.json(snap.irpf);
}
