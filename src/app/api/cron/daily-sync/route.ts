import { NextResponse, type NextRequest } from "next/server";
import { verifyCronSecretHeader } from "../../../../server/auth/family-guard";
import {
  fetchBcbMacroIndicators,
  fetchBrazilHolidaysForYear,
} from "../../../../server/connectors/bcb-and-holidays";
import { evaluateDeterministicPushAlerts } from "../../../../server/push/vapid-push";
import { getRuntimeDataset, getSnapshotForRequest } from "../../../../server/state/runtime-store";

export async function POST(req: NextRequest) {
  if (!verifyCronSecretHeader(req.headers.get("authorization"))) {
    return NextResponse.json({ error: "No autorizado (CRON_SECRET inválido)" }, { status: 401 });
  }

  const nowYear = new Date().getUTCFullYear();
  const [macro, holidays] = await Promise.all([
    fetchBcbMacroIndicators(),
    fetchBrazilHolidaysForYear(nowYear),
  ]);

  const ds = getRuntimeDataset();
  ds.macro = {
    cdiAnnualBps: macro.cdiAnnualBps,
    selicAnnualBps: macro.selicAnnualBps,
    ipca12mBps: macro.ipca12mBps,
  };

  const hogarSnap = getSnapshotForRequest("hogar", "ciclo");
  const tonySnap = getSnapshotForRequest("tony", "ciclo");
  const loliSnap = getSnapshotForRequest("loli", "ciclo");
  const alerts = evaluateDeterministicPushAlerts(hogarSnap);

  return NextResponse.json({
    ok: true,
    syncedMode: "PASSIVE_GET_ZERO_BCB_TOKENS",
    macro,
    holidaysLoaded: holidays.length,
    snapshotsPrecomputed: [hogarSnap.scope, tonySnap.scope, loliSnap.scope],
    alertsQueued: alerts.length,
    alerts,
  });
}
