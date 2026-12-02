import { NextResponse, type NextRequest } from "next/server";
import type { ViewScope } from "../../../core/reconciler";
import type { EconomicPeriod } from "../../../core/snapshot-builder";
import { ensureDatasetLoaded, getSnapshotForRequest } from "../../../server/state/runtime-store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await ensureDatasetLoaded();
  const scopeParam = req.nextUrl.searchParams.get("scope") ?? "hogar";
  const periodParam = req.nextUrl.searchParams.get("period") ?? "ciclo";

  const scope: ViewScope =
    scopeParam === "tony" || scopeParam === "loli" ? scopeParam : "hogar";
  const period: EconomicPeriod =
    periodParam === "semanal" ||
    periodParam === "mensual" ||
    periodParam === "trimestral" ||
    periodParam === "anual"
      ? periodParam
      : "ciclo";

  const snapshot = getSnapshotForRequest(scope, period);
  return NextResponse.json(snapshot);
}
