/**
 * Motor Determinista de Tarjetas de Crédito y Salud Crediticia (Open Finance Brasil):
 * Modela cada banco/institución con:
 * - Límite total aprobado (0n si el banco no tiene línea de crédito activa -> estado gris "Sin crédito")
 * - Factura a pagar este mes (currentBillCents)
 * - Comprometido en próximos meses por compras en cuotas / parcelas (futureInstallmentsCents)
 * - Crédito disponible real (availableCreditCents = totalLimit - currentBill - futureInstallments)
 */

import type { MemberRole } from "./institutions";
import { bpsToPctString, ratioToBps } from "./money";

export interface CardUtilizationInput {
  productId: string;
  institutionCode: string;
  institutionShortName?: string;
  brandDotHex?: string;
  cardName: string;
  memberRole: MemberRole;
  hasCreditLine: boolean;
  currentBillCents: bigint;        // 1. A pagar este mes (factura actual)
  futureInstallmentsCents: bigint; // 2. A pagar próximos meses (cuotas/parcelas futuras)
  usedLimitCents: bigint;          // currentBillCents + futureInstallmentsCents
  totalLimitCents: bigint;         // Crédito total aprobado (0n si sin crédito)
  paidInFull: boolean;
  hasRotativoCharges: boolean;
}

export interface BankCreditBarStatus {
  productId: string;
  institutionCode: string;
  institutionShortName: string;
  brandDotHex: string;
  cardName: string;
  memberRole: MemberRole;
  hasCreditLine: boolean;
  totalLimitCents: bigint;
  currentBillCents: bigint;
  futureInstallmentsCents: bigint;
  usedLimitCents: bigint;
  availableCreditCents: bigint;
  currentBillPctBps: number;
  futureInstallmentsPctBps: number;
  availablePctBps: number;
  utilizationBps: number;
}

export interface ScoreReading {
  cycleId: string;
  memberRole: MemberRole;
  serasa: number;
  spc: number;
  positivo: number;
}

export interface ScoreAttributionResult {
  memberRole: MemberRole;
  consolidatedUtilizationBps: number;
  highestCardCode: string | null;
  highestCardUtilizationBps: number;
  allBillsPaidFull: boolean;
  overdraftUsedCents: bigint;
  serasaDelta: number;
  spcDelta: number;
  positivoDelta: number;
  drivers: string[];
}

export const IDEAL_UTILIZATION_THRESHOLD_BPS = 3000;

export function computeBankCreditBar(card: CardUtilizationInput): BankCreditBarStatus {
  const instName = card.institutionShortName ?? card.institutionCode;
  const dotHex = card.brandDotHex ?? "#64748B";

  if (!card.hasCreditLine || card.totalLimitCents <= 0n) {
    return {
      productId: card.productId,
      institutionCode: card.institutionCode,
      institutionShortName: instName,
      brandDotHex: dotHex,
      cardName: card.cardName,
      memberRole: card.memberRole,
      hasCreditLine: false,
      totalLimitCents: 0n,
      currentBillCents: 0n,
      futureInstallmentsCents: 0n,
      usedLimitCents: 0n,
      availableCreditCents: 0n,
      currentBillPctBps: 0,
      futureInstallmentsPctBps: 0,
      availablePctBps: 0,
      utilizationBps: 0,
    };
  }

  const used = card.currentBillCents + card.futureInstallmentsCents;
  const avail = card.totalLimitCents > used ? card.totalLimitCents - used : 0n;
  const currentBps = ratioToBps(card.currentBillCents, card.totalLimitCents);
  const futureBps = ratioToBps(card.futureInstallmentsCents, card.totalLimitCents);
  const availBps = Math.max(0, 10000 - currentBps - futureBps);

  return {
    productId: card.productId,
    institutionCode: card.institutionCode,
    institutionShortName: instName,
    brandDotHex: dotHex,
    cardName: card.cardName,
    memberRole: card.memberRole,
    hasCreditLine: true,
    totalLimitCents: card.totalLimitCents,
    currentBillCents: card.currentBillCents,
    futureInstallmentsCents: card.futureInstallmentsCents,
    usedLimitCents: used,
    availableCreditCents: avail,
    currentBillPctBps: currentBps,
    futureInstallmentsPctBps: futureBps,
    availablePctBps: availBps,
    utilizationBps: ratioToBps(used, card.totalLimitCents),
  };
}

export function evaluateMemberCreditHealth(
  memberRole: MemberRole,
  cards: readonly CardUtilizationInput[],
  overdraftUsedCents: bigint,
  currentScores: ScoreReading,
  previousScores?: ScoreReading,
  previousUtilizationBps?: number
): ScoreAttributionResult {
  const memberCards = cards.filter((c) => c.memberRole === memberRole && c.hasCreditLine && c.totalLimitCents > 0n);
  let totalUsed = 0n;
  let totalLimit = 0n;
  let highestBps = 0;
  let highestCardCode: string | null = null;
  let allBillsPaidFull = true;
  let anyRotativo = false;

  for (const c of memberCards) {
    const used = c.currentBillCents + c.futureInstallmentsCents;
    totalUsed += used;
    totalLimit += c.totalLimitCents;
    const cardBps = ratioToBps(used, c.totalLimitCents);
    if (cardBps > highestBps) {
      highestBps = cardBps;
      highestCardCode = c.institutionCode;
    }
    if (!c.paidInFull) allBillsPaidFull = false;
    if (c.hasRotativoCharges) anyRotativo = true;
  }

  const consolidatedUtilizationBps = ratioToBps(totalUsed, totalLimit);
  const serasaDelta = previousScores ? currentScores.serasa - previousScores.serasa : 0;
  const spcDelta = previousScores ? currentScores.spc - previousScores.spc : 0;
  const positivoDelta = previousScores ? currentScores.positivo - previousScores.positivo : 0;

  const drivers: string[] = [];

  if (previousUtilizationBps !== undefined && consolidatedUtilizationBps < previousUtilizationBps) {
    drivers.push(
      `Uso de límite bajó ${bpsToPctString(previousUtilizationBps)} → ${bpsToPctString(consolidatedUtilizationBps)}`
    );
  }

  if (highestBps > IDEAL_UTILIZATION_THRESHOLD_BPS && highestCardCode) {
    drivers.push(
      `Tarjeta ${highestCardCode} en ${bpsToPctString(highestBps)} (>30% umbral Cadastro Positivo)`
    );
  } else if (consolidatedUtilizationBps <= IDEAL_UTILIZATION_THRESHOLD_BPS) {
    drivers.push(`Utilización global óptima en ${bpsToPctString(consolidatedUtilizationBps)} (<30%)`);
  }

  if (anyRotativo || !allBillsPaidFull) {
    drivers.push("Cargo rotativo o pago parcial detectado en factura");
  } else {
    drivers.push("100% facturas pagadas sin interés rotativo");
  }

  if (overdraftUsedCents > 0n) {
    drivers.push("Uso activo de cheque especial detectado");
  }

  return {
    memberRole,
    consolidatedUtilizationBps,
    highestCardCode,
    highestCardUtilizationBps: highestBps,
    allBillsPaidFull,
    overdraftUsedCents,
    serasaDelta,
    spcDelta,
    positivoDelta,
    drivers,
  };
}
