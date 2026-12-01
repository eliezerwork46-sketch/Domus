/**
 * Motor oficial del Calendario Salarial CLT de Brasil:
 * Art. 459 §1º CLT + IN SRT nº 01: El 5º día útil incluye los SÁBADOS como día hábil,
 * excluyendo únicamente domingos y feriados nacionales oficiales de Brasil.
 */

export interface PayCycleWindow {
  cycleId: string;        // "YYYY-MM" del mes del 5º día útil de apertura
  startDate: string;      // ISO "YYYY-MM-DD" (5º día útil de este mes)
  endDate: string;        // ISO "YYYY-MM-DD" (víspera del próximo 5º día útil)
  nextPayDate: string;    // ISO "YYYY-MM-DD" (5º día útil del mes siguiente)
  totalDays: number;
}

export interface CycleProgress extends PayCycleWindow {
  referenceDate: string;
  dayIndex: number;       // 1..totalDays
  remainingDays: number;
  elapsedBps: number;     // 0..10000 (ej. 4242 = 42,42 %)
}

function pad2(n: number): string {
  return n.toString().padStart(2, "0");
}

export function formatIsoDate(year: number, month1Based: number, day: number): string {
  return `${year}-${pad2(month1Based)}-${pad2(day)}`;
}

function addDaysUtc(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return formatIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function diffDaysInclusive(startIso: string, endIso: string): number {
  const [y1, m1, d1] = startIso.split("-").map(Number);
  const [y2, m2, d2] = endIso.split("-").map(Number);
  const t1 = Date.UTC(y1!, m1! - 1, d1!);
  const t2 = Date.UTC(y2!, m2! - 1, d2!);
  return Math.floor((t2 - t1) / 86400000) + 1;
}

/** Algoritmo de Meeus/Jones/Butcher para calcular Domingo de Pascua y feriados móviles brasileños. */
function computeEasterUtc(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Genera el conjunto de feriados nacionales oficiales de Brasil para cualquier año
 * (usado como fallback determinista si BrasilAPI no está disponible o para proyecciones futuras).
 */
export function getBrazilNationalHolidays(year: number, extraHolidays?: ReadonlySet<string>): Set<string> {
  const fixed = [
    `${year}-01-01`, // Confraternização Universal
    `${year}-04-21`, // Tiradentes
    `${year}-05-01`, // Dia do Trabalhador
    `${year}-09-07`, // Independência do Brasil
    `${year}-10-12`, // Nossa Senhora Aparecida
    `${year}-11-02`, // Finados
    `${year}-11-15`, // Proclamação da República
    `${year}-11-20`, // Dia Nacional de Zumbi e da Consciência Negra (Ley 14.759)
    `${year}-12-25`, // Natal
  ];

  const easter = computeEasterUtc(year);
  const easterIso = formatIsoDate(easter.getUTCFullYear(), easter.getUTCMonth() + 1, easter.getUTCDate());
  const sextaSanta = addDaysUtc(easterIso, -2);
  const carnavalTer = addDaysUtc(easterIso, -47);
  const corpusChristi = addDaysUtc(easterIso, 60);

  const set = new Set<string>([...fixed, sextaSanta, carnavalTer, corpusChristi]);
  if (extraHolidays) {
    for (const h of extraHolidays) set.add(h);
  }
  return set;
}

/**
 * Calcula el 5º día útil de (year, month1Based) contando LUNES A SÁBADO
 * y excluyendo únicamente domingos (getUTCDay() === 0) y feriados nacionales.
 */
export function computeFifthBusinessDayClt(
  year: number,
  month1Based: number,
  customHolidays?: ReadonlySet<string>
): string {
  const holidays = getBrazilNationalHolidays(year, customHolidays);
  let businessCount = 0;

  for (let day = 1; day <= 31; day++) {
    const dt = new Date(Date.UTC(year, month1Based - 1, day));
    if (dt.getUTCMonth() !== month1Based - 1) break;

    const dow = dt.getUTCDay(); // 0 = Domingo, 1..6 = Lunes..Sábado
    const iso = formatIsoDate(year, month1Based, day);
    const isWorkingDayForPayroll = dow !== 0 && !holidays.has(iso);

    if (isWorkingDayForPayroll) {
      businessCount += 1;
      if (businessCount === 5) {
        return iso;
      }
    }
  }

  throw new Error(`No se pudo calcular el 5º día útil para ${year}-${month1Based}`);
}

export function getCycleWindowForMonth(
  year: number,
  month1Based: number,
  customHolidays?: ReadonlySet<string>
): PayCycleWindow {
  const startDate = computeFifthBusinessDayClt(year, month1Based, customHolidays);
  const nextYear = month1Based === 12 ? year + 1 : year;
  const nextMonth = month1Based === 12 ? 1 : month1Based + 1;
  const nextPayDate = computeFifthBusinessDayClt(nextYear, nextMonth, customHolidays);
  const endDate = addDaysUtc(nextPayDate, -1);
  const totalDays = diffDaysInclusive(startDate, endDate);

  return {
    cycleId: `${year}-${pad2(month1Based)}`,
    startDate,
    endDate,
    nextPayDate,
    totalDays,
  };
}

/** Determina a qué ciclo salarial del 5º día útil pertenece cualquier fecha ISO "YYYY-MM-DD". */
export function resolveActiveCycleForDate(
  isoDate: string,
  customHolidays?: ReadonlySet<string>
): CycleProgress {
  const [y, m] = isoDate.split("-").map(Number);
  const currentMonthFifth = computeFifthBusinessDayClt(y!, m!, customHolidays);

  let cycleYear = y!;
  let cycleMonth = m!;
  if (isoDate < currentMonthFifth) {
    cycleMonth = m === 1 ? 12 : m! - 1;
    cycleYear = m === 1 ? y! - 1 : y!;
  }

  const win = getCycleWindowForMonth(cycleYear, cycleMonth, customHolidays);
  const dayIndex = Math.max(1, Math.min(win.totalDays, diffDaysInclusive(win.startDate, isoDate)));
  const remainingDays = Math.max(0, win.totalDays - dayIndex);
  const elapsedBps = Math.round((dayIndex / win.totalDays) * 10000);

  return {
    ...win,
    referenceDate: isoDate,
    dayIndex,
    remainingDays,
    elapsedBps,
  };
}
