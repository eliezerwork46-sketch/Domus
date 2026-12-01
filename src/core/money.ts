/**
 * Aritmética monetaria exacta en centavos enteros (BIGINT estilo Stripe).
 * Evita al 100% errores IEEE-754 (0.1 + 0.2 !== 0.3).
 */

export interface FormattedBrlParts {
  sign: "" | "+" | "−";
  currency: "R$";
  integerPart: string; // e.g. "156.340"
  centsPart: string;   // e.g. ",00"
  full: string;        // e.g. "R$ 156.340,00"
}

export function brlToCents(reais: number | string): bigint {
  if (typeof reais === "number") {
    return BigInt(Math.round(reais * 100));
  }
  const cleaned = reais
    .replace(/[R$\s]/g, "")
    .replace(/\.(?=\d{3}(?:\D|$))/g, "")
    .replace(",", ".");
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Monto BRL inválido: ${reais}`);
  }
  return BigInt(Math.round(parsed * 100));
}

export function centsToParts(cents: bigint, showPlusSign = false): FormattedBrlParts {
  const isNeg = cents < 0n;
  const abs = isNeg ? -cents : cents;
  const whole = abs / 100n;
  const rem = abs % 100n;

  const intStr = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const centsStr = "," + rem.toString().padStart(2, "0");
  const sign: "" | "+" | "−" = isNeg ? "−" : showPlusSign && cents > 0n ? "+" : "";
  const prefix = sign ? `${sign} R$ ` : "R$ ";

  return {
    sign,
    currency: "R$",
    integerPart: intStr,
    centsPart: centsStr,
    full: `${prefix}${intStr}${centsStr}`,
  };
}

export function sumCents(values: readonly bigint[]): bigint {
  let acc = 0n;
  for (const v of values) acc += v;
  return acc;
}

/** Calcula porcentaje en puntos básicos (10000 bps = 100.00 %) con redondeo half-up. */
export function ratioToBps(numerator: bigint, denominator: bigint): number {
  if (denominator === 0n) return 0;
  const scaled = (numerator * 100000n) / denominator;
  const rounded = (scaled + (scaled >= 0n ? 5n : -5n)) / 10n;
  return Number(rounded);
}

/** Aplica puntos básicos (ej. 2000 bps = 20 %) sobre centavos enteros. */
export function applyBps(amountCents: bigint, bps: number): bigint {
  return (amountCents * BigInt(Math.round(bps))) / 10000n;
}

export function bpsToPctString(bps: number, decimals = 1): string {
  const val = bps / 100;
  return val.toFixed(decimals).replace(".", ",") + "%";
}

/**
 * Ecuación exacta de Fisher para rendimiento real descontando inflación IPCA:
 * r_real = ((1 + r_nominal) / (1 + r_ipca)) - 1
 * Entradas y salida en puntos básicos (bps, donde 1242 = 12,42 %).
 */
export function computeRealReturnBps(nominalBps: number, ipcaBps: number): number {
  const nom = 1 + nominalBps / 10000;
  const inf = 1 + ipcaBps / 10000;
  if (inf <= 0) return nominalBps;
  const real = nom / inf - 1;
  return Math.round(real * 10000);
}
