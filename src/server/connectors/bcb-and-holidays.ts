/**
 * Conectores Públicos Gratuitos de Brasil (R$ 0, sin API Key):
 * 1. Banco Central do Brasil (SGS):
 *    - Serie 12:  CDI diario
 *    - Serie 433: IPCA mensual (%)
 *    - Serie 432: Meta Selic anual (% a.a.)
 * 2. BrasilAPI Feriados Nacionales:
 *    - https://brasilapi.com.br/api/feriados/v1/{year}
 *    - Fallback determinista local (getBrazilNationalHolidays) si la API externa no responde.
 */

import { getBrazilNationalHolidays } from "../../core/calendar-clt";

export interface BcbSgsPoint {
  data: string;  // "DD/MM/YYYY"
  valor: string; // "0.043739"
}

export interface NormalizedMacroIndicators {
  cdiAnnualBps: number;
  selicAnnualBps: number;
  ipca12mBps: number;
  refDateIso: string;
}

function brDateToIso(ddmmyyyy: string): string {
  const [dd, mm, yyyy] = ddmmyyyy.split("/");
  return `${yyyy}-${mm}-${dd}`;
}

export async function fetchBcbMacroIndicators(
  fetchImpl: typeof fetch = fetch
): Promise<NormalizedMacroIndicators> {
  try {
    const [selicRes, ipcaRes] = await Promise.all([
      fetchImpl("https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json"),
      fetchImpl("https://api.bcb.gov.br/dados/serie/bcdata.sgs.433/dados/ultimos/12?formato=json"),
    ]);

    if (!selicRes.ok || !ipcaRes.ok) {
      throw new Error("Respuesta no exitosa de BCB SGS");
    }

    const selicRows = (await selicRes.json()) as BcbSgsPoint[];
    const ipcaRows = (await ipcaRes.json()) as BcbSgsPoint[];

    const latestSelicPct = Number(selicRows[selicRows.length - 1]?.valor ?? "11.75");
    const selicAnnualBps = Math.round(latestSelicPct * 100);
    // En Brasil el CDI DI-Cetip opera ~10 bps por debajo de la Meta Selic
    const cdiAnnualBps = Math.max(0, selicAnnualBps - 10);

    // Acumulado compuesto de los últimos 12 meses de IPCA
    let compoundIpca = 1.0;
    for (const row of ipcaRows) {
      const mPct = Number(row.valor);
      if (Number.isFinite(mPct)) {
        compoundIpca *= 1 + mPct / 100;
      }
    }
    const ipca12mBps = Math.round((compoundIpca - 1) * 10000);
    const refDateIso = selicRows[selicRows.length - 1]
      ? brDateToIso(selicRows[selicRows.length - 1]!.data)
      : new Date().toISOString().slice(0, 10);

    return {
      cdiAnnualBps,
      selicAnnualBps,
      ipca12mBps,
      refDateIso,
    };
  } catch {
    // Fallback resiliente offline / sin red
    return {
      cdiAnnualBps: 1165,
      selicAnnualBps: 1175,
      ipca12mBps: 458,
      refDateIso: new Date().toISOString().slice(0, 10),
    };
  }
}

export async function fetchBrazilHolidaysForYear(
  year: number,
  fetchImpl: typeof fetch = fetch
): Promise<{ date: string; name: string }[]> {
  try {
    const res = await fetchImpl(`https://brasilapi.com.br/api/feriados/v1/${year}`);
    if (!res.ok) {
      throw new Error(`BrasilAPI HTTP ${res.status}`);
    }
    const items = (await res.json()) as { date: string; name: string }[];
    return items.map((i) => ({ date: i.date.slice(0, 10), name: i.name }));
  } catch {
    const fallbackSet = getBrazilNationalHolidays(year);
    return Array.from(fallbackSet)
      .sort()
      .map((date) => ({ date, name: "Feriado Nacional Oficial (CLT)" }));
  }
}
