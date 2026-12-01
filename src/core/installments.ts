/**
 * Proyector de Escalera de Extinción de Parcelamentos a 12 Meses (Open Finance Brasil).
 */

import { ratioToBps } from "./money";

export interface ActiveInstallmentPlan {
  id: string;
  description: string;
  institutionCode: string;
  memberRole: "tony" | "loli";
  currentInstallment: number; // ej. 3
  totalInstallments: number;  // ej. 6
  monthlyInstallmentCents: bigint;
}

export interface MonthlyInstallmentStep {
  monthOffset: number; // 1..12 (1 = próximo ciclo)
  cycleId: string;     // "YYYY-MM"
  label: string;       // "Ene 27"
  committedCents: bigint;
  freedDeltaCents: bigint; // Cuánto baja respecto al mes anterior cuando terminan cuotas
  activeCount: number;
}

export interface InstallmentLadderSummary {
  steps: MonthlyInstallmentStep[];
  totalRemainingFutureCents: bigint;
  nextCycleCommittedCents: bigint;
  nextCycleIncomeCommitmentBps: number;
  bestReliefStep: MonthlyInstallmentStep | null;
}

const SHORT_MONTHS_ES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

function addMonths(baseCycleId: string, offset: number): { cycleId: string; label: string } {
  const [y, m] = baseCycleId.split("-").map(Number);
  const totalMonths = y! * 12 + (m! - 1) + offset;
  const ny = Math.floor(totalMonths / 12);
  const nm = (totalMonths % 12) + 1;
  const cycleId = `${ny}-${nm.toString().padStart(2, "0")}`;
  const label = `${SHORT_MONTHS_ES[nm - 1]} ${String(ny).slice(-2)}`;
  return { cycleId, label };
}

export function buildInstallmentStaircase(
  plans: readonly ActiveInstallmentPlan[],
  currentCycleId: string,
  monthlyBaseIncomeCents: bigint,
  horizonMonths = 12
): InstallmentLadderSummary {
  const steps: MonthlyInstallmentStep[] = [];
  let totalRemainingFutureCents = 0n;
  let prevCommitted: bigint | null = null;
  let bestReliefStep: MonthlyInstallmentStep | null = null;

  for (let offset = 1; offset <= horizonMonths; offset++) {
    const { cycleId, label } = addMonths(currentCycleId, offset);
    let committedCents = 0n;
    let activeCount = 0;

    for (const plan of plans) {
      const remainingAfterCurrent = plan.totalInstallments - plan.currentInstallment;
      if (offset <= remainingAfterCurrent) {
        committedCents += plan.monthlyInstallmentCents;
        activeCount += 1;
      }
    }

    totalRemainingFutureCents += committedCents;
    const freedDeltaCents =
      prevCommitted !== null && prevCommitted > committedCents ? prevCommitted - committedCents : 0n;

    const step: MonthlyInstallmentStep = {
      monthOffset: offset,
      cycleId,
      label,
      committedCents,
      freedDeltaCents,
      activeCount,
    };
    steps.push(step);

    if (freedDeltaCents > 0n && (!bestReliefStep || freedDeltaCents > bestReliefStep.freedDeltaCents)) {
      bestReliefStep = step;
    }

    prevCommitted = committedCents;
  }

  const nextCycleCommittedCents = steps[0]?.committedCents ?? 0n;
  const nextCycleIncomeCommitmentBps = ratioToBps(nextCycleCommittedCents, monthlyBaseIncomeCents);

  return {
    steps,
    totalRemainingFutureCents,
    nextCycleCommittedCents,
    nextCycleIncomeCommitmentBps,
    bestReliefStep,
  };
}
