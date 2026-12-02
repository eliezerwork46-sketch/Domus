/**
 * Compilador Determinista Compatible con Open Finance Brasil para Tony y Loli:
 * Responde en <1ms todas las preguntas clave de liquidez, cuentas activas, ahorros,
 * tarjetas de crédito (límite, usado, este mes, próximos meses y barras apiladas por banco con estado gris "Sin crédito"),
 * historial jerárquico Open Finance (Institución -> Cuenta o Tarjeta) y proyecciones de pareja.
 */

import { resolveActiveCycleForDate } from "./calendar-clt";
import { computeBankCreditBar, evaluateMemberCreditHealth } from "./credit-health";
import { normalizeRawSignature, type DomusDataset } from "./demo-dataset";
import { getInstitutionByCode, INSTITUTIONS_CATALOG } from "./institutions";
import { buildInstallmentStaircase } from "./installments";
import { generateIrpfAnnualReport } from "./irpf-engine";
import {
  bpsToPctString,
  centsToParts,
  computeRealReturnBps,
  ratioToBps,
  sumCents,
  type FormattedBrlParts,
} from "./money";
import {
  aggregateCycleTotals,
  classifyStructuralFlow,
  type FlowKind,
  type ViewScope,
} from "./reconciler";

export type EconomicPeriod = "semanal" | "ciclo" | "mensual" | "trimestral" | "anual";

export interface MoneyDto {
  cents: string;
  reais: number;
  parts: FormattedBrlParts;
}

export function toMoneyDto(cents: bigint, showPlus = false): MoneyDto {
  return {
    cents: cents.toString(),
    reais: Number(cents) / 100,
    parts: centsToParts(cents, showPlus),
  };
}

export interface BurnCurvePoint {
  day: number;
  dateLabel: string;
  actualRemainingReais: number | null;
  projectedRemainingReais: number | null;
  idealPaceReais: number;
}

export interface WaterfallBarDto {
  key: string;
  label: string;
  amount: MoneyDto;
  kind: "inflow" | "outflow" | "saving" | "margin";
}

export interface HeatmapCellDto {
  dateIso: string;
  dayOfMonth: number;
  dow: number;
  weekRow: number;
  spendReais: number;
  intensity: 0 | 1 | 2 | 3 | 4;
}

export interface BudgetRowDto {
  id: string;
  slug: string;
  name: string;
  isFixed: boolean;
  colorHex: string;
  baseLimitReais: number;
  spent: MoneyDto;
  tonySpent: MoneyDto;
  loliSpent: MoneyDto;
  tonySharePct: number;
  loliSharePct: number;
  limit: MoneyDto;
  remaining: MoneyDto;
  usedBps: number;
  usedPctLabel: string;
  status: "OPTIMO" | "ATENCION" | "EXCEDIDO";
}

export interface PieSliceDto {
  key: string;
  label: string;
  colorHex: string;
  amount: MoneyDto;
  shareBps: number;
  sharePctLabel: string;
  txCount: number;
}

export interface CreditSummaryBucketDto {
  limit: MoneyDto;
  used: MoneyDto;
  thisMonth: MoneyDto;
  futureMonths: MoneyDto;
  available: MoneyDto;
  utilizationBps: number;
  utilizationLabel: string;
}

export interface BankCreditStackedBarDto {
  productId: string;
  institutionCode: string;
  institutionShortName: string;
  brandDotHex: string;
  cardName: string;
  memberRole: "tony" | "loli";
  hasCreditLine: boolean;
  totalLimit: MoneyDto;
  thisMonth: MoneyDto;
  futureMonths: MoneyDto;
  used: MoneyDto;
  available: MoneyDto;
  thisMonthPct: number;
  futureMonthsPct: number;
  availablePct: number;
  utilizationLabel: string;
}

export interface OpenFinanceProductOptionDto {
  productId: string;
  institutionCode: string;
  institutionShortName: string;
  brandDotHex: string;
  memberRole: "tony" | "loli";
  productKind: "ACCOUNT" | "CREDIT_CARD";
  label: string;
}

export interface DashboardSnapshot {
  generatedAt: string;
  scope: ViewScope;
  economicPeriod: EconomicPeriod;
  cycle: {
    cycleId: string;
    startDate: string;
    endDate: string;
    nextPayDate: string;
    dayIndex: number;
    totalDays: number;
    remainingDays: number;
    elapsedBps: number;
    elapsedPctLabel: string;
  };
  macro: {
    cdiAnnualLabel: string;
    selicAnnualLabel: string;
    ipca12mLabel: string;
    realPortfolioReturnLabel: string;
    weightedPortfolioCdiEqLabel: string;
  };
  /** Bloque maestro para Pantalla 1 (responde todas las preguntas al iniciar sesión) */
  coupleOverview: {
    totalMoney: {
      tony: MoneyDto;
      loli: MoneyDto;
      combined: MoneyDto;
    };
    activeChecking: {
      tony: MoneyDto;
      loli: MoneyDto;
      combined: MoneyDto;
    };
    savings: {
      tony: MoneyDto;
      loli: MoneyDto;
      combined: MoneyDto;
    };
    accountsTony: {
      id: string;
      productId: string;
      institutionCode: string;
      shortName: string;
      accountName: string;
      brandDotHex: string;
      balance: MoneyDto;
    }[];
    accountsLoli: {
      id: string;
      productId: string;
      institutionCode: string;
      shortName: string;
      accountName: string;
      brandDotHex: string;
      balance: MoneyDto;
    }[];
    creditSummary: {
      tony: CreditSummaryBucketDto;
      loli: CreditSummaryBucketDto;
      combined: CreditSummaryBucketDto;
    };
    bankStackedBars: BankCreditStackedBarDto[];
    futureBills12m: {
      monthOffset: number;
      cycleId: string;
      label: string;
      tonyReais: number;
      loliReais: number;
      combinedReais: number;
      freedDeltaReais: number;
      activeCount: number;
    }[];
    activeInstallmentPlans: {
      id: string;
      description: string;
      institutionCode: string;
      institutionShortName: string;
      memberRole: "tony" | "loli";
      progressLabel: string;
      remainingMonths: number;
      monthlyAmount: MoneyDto;
      remainingTotal: MoneyDto;
    }[];
    monthlySavingsEvolution: {
      label: string;
      tonySavedReais: number;
      loliSavedReais: number;
      combinedSavedReais: number;
      cumulativeSavingsReais: number;
    }[];
  };
  pulse: {
    freeMargin: MoneyDto;
    dailySafeSpend: MoneyDto;
    incomeBase: MoneyDto;
    expectedIncomeBase: MoneyDto;
    pendingIncomeBase: MoneyDto;
    incomeExtraClt: MoneyDto;
    fixedExpenses: MoneyDto;
    variableExpenses: MoneyDto;
    investedNet: MoneyDto;
    internalTransferNet: MoneyDto;
    neutralizedBoletos: MoneyDto;
    savingsRateBps: number;
    savingsRateLabel: string;
    receivedPayrollsCount: number;
    expectedPayrollsCount: number;
    payrollStatusLabel: string;
    payrollItems: {
      id: string;
      memberRole: "tony" | "loli";
      institutionCode: string;
      label: string;
      pattern: string;
      incomeMode: "FIXED_CLT" | "VARIABLE" | "BIWEEKLY";
      isActive: boolean;
      expected: MoneyDto;
      received: MoneyDto;
      delta: MoneyDto;
      isAccredited: boolean;
    }[];
    burnCurve: BurnCurvePoint[];
  };
  economic: {
    periodTitle: string;
    periodHeadline: MoneyDto;
    periodIncome: MoneyDto;
    periodOutflow: MoneyDto;
    periodSaved: MoneyDto;
    savingsRateLabel: string;
    series: {
      label: string;
      incomeReais: number;
      fixedReais: number;
      variableReais: number;
      savedReais: number;
      realNetWorthReais: number;
      nominalNetWorthReais: number;
    }[];
    waterfall: WaterfallBarDto[];
    heatmap: HeatmapCellDto[];
  };
  budgets: {
    totalBudgeted: MoneyDto;
    totalSpent: MoneyDto;
    globalUsedBps: number;
    globalUsedLabel: string;
    rows: BudgetRowDto[];
    expensePieByDescription: PieSliceDto[];
    expensePieByCategory: PieSliceDto[];
    incomePieByDescription: PieSliceDto[];
    cards: {
      institutionCode: string;
      cardName: string;
      memberRole: "tony" | "loli";
      used: MoneyDto;
      limit: MoneyDto;
      utilizationBps: number;
      utilizationLabel: string;
      paidInFull: boolean;
    }[];
    installments: {
      nextCycleCommitted: MoneyDto;
      totalFutureRemaining: MoneyDto;
      incomeCommitmentLabel: string;
      reliefLabel: string;
      steps: {
        monthOffset: number;
        cycleId: string;
        label: string;
        committedReais: number;
        freedDeltaReais: number;
        activeCount: number;
      }[];
    };
  };
  wealth: {
    netWorth: MoneyDto;
    liquidChecking: MoneyDto;
    investedNet: MoneyDto;
    monthlyGain: MoneyDto;
    realReturnLabel: string;
    wealthSeries: {
      label: string;
      nominalReais: number;
      realIpcaAdjustedReais: number;
      cdiBenchmarkReais: number;
    }[];
    allocation: {
      assetClass: string;
      label: string;
      colorHex: string;
      amount: MoneyDto;
      sharePctLabel: string;
      shareBps: number;
    }[];
    positions: {
      id: string;
      memberRole: "tony" | "loli";
      institutionCode: string;
      name: string;
      indexer: string;
      netAmount: MoneyDto;
      cdiEqLabel: string;
      spreadVsCdiBps: number;
      underperformingAlert: boolean;
      isTaxExempt: boolean;
      liquidityDays: number;
    }[];
    goals: {
      id: string;
      name: string;
      current: MoneyDto;
      target: MoneyDto;
      progressBps: number;
      progressLabel: string;
      targetDate: string;
      isEmergencyFund: boolean;
    }[];
    connections: {
      id: string;
      memberRole: "tony" | "loli";
      institutionCode: string;
      shortName: string;
      brandDotHex: string;
      priorityRank: number;
      syncLivePluggy: boolean;
      balance: MoneyDto;
      lastSyncedIso: string;
    }[];
  };
  credit: {
    activeMemberScores: {
      memberRole: "tony" | "loli";
      serasa: number;
      spc: number;
      positivo: number;
      serasaDelta: number;
      spcDelta: number;
      positivoDelta: number;
      utilizationLabel: string;
      utilizationBps: number;
      drivers: string[];
    }[];
    trajectory: {
      cycleId: string;
      label: string;
      serasa: number;
      spc: number;
      positivo: number;
    }[];
    pixRules: {
      id: string;
      counterpartyHmac: string;
      displayAlias: string;
      maskedDoc: string;
      categorySlug: string;
      flowKind: string;
      hitCount: number;
    }[];
    availableBanks: {
      code: string;
      shortName: string;
      brandDotHex: string;
    }[];
    openFinanceProducts: OpenFinanceProductOptionDto[];
    availableMonths: string[];
    descriptionSuggestions: string[];
    ledger: {
      id: string;
      cycleId: string;
      monthKey: string;
      txDate: string;
      memberRole: "tony" | "loli";
      institutionCode: string;
      institutionShortName: string;
      brandDotHex: string;
      productId: string;
      productKind: "ACCOUNT" | "CREDIT_CARD";
      productLabel: string;
      descriptionRaw: string;
      descriptionClean: string;
      categorySlug: string;
      categoryName: string;
      flowKind: FlowKind;
      amount: MoneyDto;
      installmentBadge: string | null;
      needsReview: boolean;
      counterpartyHmac: string | null;
      counterpartyMasked: string | null;
    }[];
  };
  irpf: {
    taxYear: number;
    reports: {
      memberRole: "tony" | "loli";
      exemptYields: MoneyDto;
      taxableExclusiveYields: MoneyDto;
      deductibleHealth: MoneyDto;
      deductibleEducation: MoneyDto;
      deductiblePgbl: MoneyDto;
      bensEDireitos: {
        grupo: string;
        codigo: string;
        cnpjFonte: string;
        instituicao: string;
        discriminacaoSugerida: string;
        situacaoAnterior: MoneyDto;
        situacaoAtual: MoneyDto;
      }[];
    }[];
  };
}

const ASSET_CLASS_META: Record<string, { label: string; colorHex: string }> = {
  CDI_LIQUID: { label: "Liquidez Diaria CDI", colorHex: "#34D399" },
  LCI_LCA: { label: "LCI / LCA Exentas IR", colorHex: "#F3D77D" },
  TESOURO_IPCA: { label: "Tesouro IPCA+ Real", colorHex: "#60A5FA" },
  FII_ETF: { label: "FIIs & ETFs Globales", colorHex: "#C084FC" },
  PREVIDENCIA: { label: "Previdência PGBL", colorHex: "#38BDF8" },
};

const HOMEBANK_PIE_PALETTE = [
  "#34D399",
  "#F3D77D",
  "#38BDF8",
  "#C084FC",
  "#FB923C",
  "#60A5FA",
  "#F472B6",
  "#2DD4BF",
  "#FACC15",
  "#818CF8",
];

function addDaysIso(iso: string, delta: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + delta));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function buildPieSlices(
  entries: { key: string; label: string; cents: bigint; count: number; colorHex?: string }[],
  maxSlices = 8
): PieSliceDto[] {
  const positive = entries
    .filter((e) => e.cents > 0n)
    .sort((a, b) => (b.cents > a.cents ? 1 : b.cents < a.cents ? -1 : 0));
  const total = sumCents(positive.map((p) => p.cents));
  if (total <= 0n) return [];

  const top = positive.slice(0, maxSlices);
  const rest = positive.slice(maxSlices);
  if (rest.length > 0) {
    top.push({
      key: "otros",
      label: `Otros (${rest.length})`,
      cents: sumCents(rest.map((r) => r.cents)),
      count: rest.reduce((a, r) => a + r.count, 0),
      colorHex: "#64748B",
    });
  }

  return top.map((item, idx) => {
    const shareBps = ratioToBps(item.cents, total);
    return {
      key: item.key,
      label: item.label,
      colorHex: item.colorHex ?? HOMEBANK_PIE_PALETTE[idx % HOMEBANK_PIE_PALETTE.length]!,
      amount: toMoneyDto(item.cents),
      shareBps,
      sharePctLabel: bpsToPctString(shareBps, 1),
      txCount: item.count,
    };
  });
}

function summarizeCreditCards(
  cards: { hasCreditLine: boolean; totalLimitCents: bigint; currentBillCents: bigint; futureInstallmentsCents: bigint }[]
): CreditSummaryBucketDto {
  const active = cards.filter((c) => c.hasCreditLine && c.totalLimitCents > 0n);
  const limitCents = sumCents(active.map((c) => c.totalLimitCents));
  const thisMonthCents = sumCents(active.map((c) => c.currentBillCents));
  const futureCents = sumCents(active.map((c) => c.futureInstallmentsCents));
  const usedCents = thisMonthCents + futureCents;
  const availCents = limitCents > usedCents ? limitCents - usedCents : 0n;
  const uBps = ratioToBps(usedCents, limitCents);

  return {
    limit: toMoneyDto(limitCents),
    used: toMoneyDto(usedCents),
    thisMonth: toMoneyDto(thisMonthCents),
    futureMonths: toMoneyDto(futureCents),
    available: toMoneyDto(availCents),
    utilizationBps: uBps,
    utilizationLabel: bpsToPctString(uBps, 1),
  };
}

export function buildDashboardSnapshot(
  dataset: DomusDataset,
  scope: ViewScope = "hogar",
  economicPeriod: EconomicPeriod = "ciclo"
): DashboardSnapshot {
  const cycleProg = resolveActiveCycleForDate(dataset.referenceDate);
  const categoryBySlug = new Map(dataset.categories.map((c) => [c.slug, c]));
  const pixByHmac = new Map(dataset.pixRules.map((p) => [p.counterpartyHmac, p]));
  const descMemByKey = new Map(dataset.descriptionMemory.map((m) => [m.matchKey, m]));

  // Catálogo jerárquico de Productos Financieros Open Finance Brasil (Institución -> Cuenta o Tarjeta)
  const openFinanceProducts: OpenFinanceProductOptionDto[] = [];
  const productMetaMap = new Map<string, OpenFinanceProductOptionDto>();

  for (const conn of dataset.connections) {
    const ownerLabel = conn.memberRole === "tony" ? "Tony" : "Loli";
    const opt: OpenFinanceProductOptionDto = {
      productId: conn.accountProductId,
      institutionCode: conn.institutionCode,
      institutionShortName: conn.shortName,
      brandDotHex: conn.brandDotHex,
      memberRole: conn.memberRole,
      productKind: "ACCOUNT",
      label: `${conn.accountName} (${ownerLabel})`,
    };
    openFinanceProducts.push(opt);
    productMetaMap.set(opt.productId, opt);
  }

  for (const card of dataset.cards) {
    if (!card.hasCreditLine || card.totalLimitCents <= 0n) continue;
    const ownerLabel = card.memberRole === "tony" ? "Tony" : "Loli";
    const inst = getInstitutionByCode(card.institutionCode);
    const opt: OpenFinanceProductOptionDto = {
      productId: card.productId,
      institutionCode: card.institutionCode,
      institutionShortName: card.institutionShortName ?? inst?.shortName ?? card.institutionCode,
      brandDotHex: card.brandDotHex ?? inst?.brandDotHex ?? "#94A3B8",
      memberRole: card.memberRole,
      productKind: "CREDIT_CARD",
      label: `Tarjeta ${card.cardName} (${ownerLabel})`,
    };
    openFinanceProducts.push(opt);
    productMetaMap.set(opt.productId, opt);
  }

  // 1. Enriquece transacciones aplicando Memoria de Descripciones + Jerarquía Open Finance
  const enrichedAllTxs = dataset.transactions.map((tx) => {
    const rawSig = normalizeRawSignature(tx.descriptionRaw);
    const memHit =
      (tx.counterpartyHmac ? descMemByKey.get(tx.counterpartyHmac) : undefined) ??
      descMemByKey.get(rawSig);
    const pixRule = tx.counterpartyHmac ? pixByHmac.get(tx.counterpartyHmac) : undefined;

    const effectiveSlug = memHit?.categorySlug ?? pixRule?.categorySlug ?? tx.categorySlug;
    const cat = categoryBySlug.get(effectiveSlug) ?? dataset.categories[0];
    const effectiveClean = memHit?.descriptionClean ?? pixRule?.displayAlias ?? tx.descriptionClean;

    const flowKind: FlowKind =
      memHit?.flowKind ??
      pixRule?.flowKind ??
      classifyStructuralFlow(
        {
          ...tx,
          categoryIsFixed: cat?.isFixed ?? false,
        },
        dataset.familyMemberHmacs,
        dataset.payrollRules
      );

    const inst = getInstitutionByCode(tx.institutionCode);
    const fallbackProdId = `${tx.isCreditCardTx ? "card" : "acc"}-${tx.memberRole}-${tx.institutionCode.toLowerCase()}`;
    const resolvedProdId = tx.productId || fallbackProdId;
    const prodMeta = productMetaMap.get(resolvedProdId);
    const ownerName = tx.memberRole === "tony" ? "Tony" : "Loli";

    return {
      ...tx,
      productId: resolvedProdId,
      productKind: (tx.isCreditCardTx ? "CREDIT_CARD" : "ACCOUNT") as "ACCOUNT" | "CREDIT_CARD",
      productLabel:
        prodMeta?.label ??
        `${tx.isCreditCardTx ? "Tarjeta" : "Cuenta"} ${inst?.shortName ?? tx.institutionCode} (${ownerName})`,
      monthKey: tx.txDate.slice(0, 7),
      categorySlug: effectiveSlug,
      descriptionClean: effectiveClean,
      categoryIsFixed: cat?.isFixed ?? false,
      categoryName: cat?.name ?? "General",
      institutionShortName: inst?.shortName ?? tx.institutionCode,
      brandDotHex: inst?.brandDotHex ?? "#94A3B8",
      flowKind,
      needsReview: memHit || pixRule ? false : Boolean(tx.needsReview),
    };
  });

  const suggestionSet = new Set<string>();
  for (const m of dataset.descriptionMemory) {
    if (m.descriptionClean.trim()) suggestionSet.add(m.descriptionClean.trim());
  }
  for (const p of dataset.pixRules) {
    if (p.displayAlias.trim()) suggestionSet.add(p.displayAlias.trim());
  }
  for (const tx of enrichedAllTxs) {
    if (tx.descriptionClean.trim()) suggestionSet.add(tx.descriptionClean.trim());
  }
  const descriptionSuggestions = Array.from(suggestionSet).sort((a, b) => a.localeCompare(b, "es"));

  const monthSet = new Set<string>(enrichedAllTxs.map((t) => t.monthKey));
  const availableMonths = Array.from(monthSet).sort((a, b) => b.localeCompare(a));

  const activeCycleTxs = enrichedAllTxs.filter((tx) => tx.cycleId === dataset.activeCycleId);
  const totals = aggregateCycleTotals(activeCycleTxs, scope, dataset.payrollRules);

  const safeRemainingDays = Math.max(1, cycleProg.remainingDays);
  const dailySafeCents = totals.freeMarginCents > 0n ? totals.freeMarginCents / BigInt(safeRemainingDays) : 0n;

  // =========================================================================
  // PANTALLA 1: CÁLCULO EXACTO DE LIQUIDEZ, CUENTAS, AHORROS Y BARRAS APILADAS DE CRÉDITO
  // =========================================================================
  const connsTony = dataset.connections
    .filter((c) => c.memberRole === "tony" && c.checkingBalanceCents > 0n)
    .sort((a, b) => a.priorityRank - b.priorityRank);
  const connsLoli = dataset.connections
    .filter((c) => c.memberRole === "loli" && c.checkingBalanceCents > 0n)
    .sort((a, b) => a.priorityRank - b.priorityRank);

  const checkingTonyCents = sumCents(dataset.connections.filter((c) => c.memberRole === "tony").map((c) => c.checkingBalanceCents));
  const checkingLoliCents = sumCents(dataset.connections.filter((c) => c.memberRole === "loli").map((c) => c.checkingBalanceCents));
  const checkingCombinedCents = checkingTonyCents + checkingLoliCents;

  const savingsTonyCents = sumCents(dataset.investments.filter((i) => i.memberRole === "tony").map((i) => i.netCents));
  const savingsLoliCents = sumCents(dataset.investments.filter((i) => i.memberRole === "loli").map((i) => i.netCents));
  const savingsCombinedCents = savingsTonyCents + savingsLoliCents;

  const totalMoneyTonyCents = checkingTonyCents + savingsTonyCents;
  const totalMoneyLoliCents = checkingLoliCents + savingsLoliCents;
  const totalMoneyCombinedCents = totalMoneyTonyCents + totalMoneyLoliCents;

  const creditTonySummary = summarizeCreditCards(dataset.cards.filter((c) => c.memberRole === "tony"));
  const creditLoliSummary = summarizeCreditCards(dataset.cards.filter((c) => c.memberRole === "loli"));
  const creditCombinedSummary = summarizeCreditCards(dataset.cards);

  function roleRank(r: "tony" | "loli"): number {
    return r === "tony" ? 0 : 1;
  }

  const scopedCardsForBars = (
    scope === "hogar" ? dataset.cards : dataset.cards.filter((c) => c.memberRole === scope)
  )
    .slice()
    .sort((a, b) => {
      // Primero tarjetas con crédito activo ordenadas por límite, luego bancos sin crédito (estado gris)
      if (a.hasCreditLine !== b.hasCreditLine) return a.hasCreditLine ? -1 : 1;
      if (b.totalLimitCents !== a.totalLimitCents) return b.totalLimitCents > a.totalLimitCents ? 1 : -1;
      return roleRank(a.memberRole) - roleRank(b.memberRole);
    });

  const bankStackedBars: BankCreditStackedBarDto[] = scopedCardsForBars.map((c) => {
    const bar = computeBankCreditBar(c);
    return {
      productId: bar.productId,
      institutionCode: bar.institutionCode,
      institutionShortName: bar.institutionShortName,
      brandDotHex: bar.brandDotHex,
      cardName: bar.cardName,
      memberRole: bar.memberRole,
      hasCreditLine: bar.hasCreditLine,
      totalLimit: toMoneyDto(bar.totalLimitCents),
      thisMonth: toMoneyDto(bar.currentBillCents),
      futureMonths: toMoneyDto(bar.futureInstallmentsCents),
      used: toMoneyDto(bar.usedLimitCents),
      available: toMoneyDto(bar.availableCreditCents),
      thisMonthPct: Math.round(bar.currentBillPctBps / 10) / 10,
      futureMonthsPct: Math.round(bar.futureInstallmentsPctBps / 10) / 10,
      availablePct: Math.round(bar.availablePctBps / 10) / 10,
      utilizationLabel: bar.hasCreditLine ? bpsToPctString(bar.utilizationBps, 1) : "Sin crédito",
    };
  });

  // Proyección de Facturas a 12 Meses separada por Tony y Loli (considerando cuotas)
  const ladderTony = buildInstallmentStaircase(
    dataset.installmentPlans.filter((p) => p.memberRole === "tony"),
    dataset.activeCycleId,
    1275000n,
    12
  );
  const ladderLoli = buildInstallmentStaircase(
    dataset.installmentPlans.filter((p) => p.memberRole === "loli"),
    dataset.activeCycleId,
    575000n,
    12
  );
  const ladderCombined = buildInstallmentStaircase(
    dataset.installmentPlans,
    dataset.activeCycleId,
    1850000n,
    12
  );

  const futureBills12m = ladderCombined.steps.map((st, idx) => ({
    monthOffset: st.monthOffset,
    cycleId: st.cycleId,
    label: st.label,
    tonyReais: Number(ladderTony.steps[idx]?.committedCents ?? 0n) / 100,
    loliReais: Number(ladderLoli.steps[idx]?.committedCents ?? 0n) / 100,
    combinedReais: Number(st.committedCents) / 100,
    freedDeltaReais: Number(st.freedDeltaCents) / 100,
    activeCount: st.activeCount,
  }));

  const activeInstallmentPlans = dataset.installmentPlans
    .filter((p) => (scope === "hogar" ? true : p.memberRole === scope))
    .map((p) => {
      const remMonths = Math.max(0, p.totalInstallments - p.currentInstallment);
      const inst = getInstitutionByCode(p.institutionCode);
      return {
        id: p.id,
        description: p.description,
        institutionCode: p.institutionCode,
        institutionShortName: inst?.shortName ?? p.institutionCode,
        memberRole: p.memberRole,
        progressLabel: `${p.currentInstallment}/${p.totalInstallments}`,
        remainingMonths: remMonths,
        monthlyAmount: toMoneyDto(p.monthlyInstallmentCents),
        remainingTotal: toMoneyDto(p.monthlyInstallmentCents * BigInt(remMonths)),
      };
    });

  let cumSavingsReais = 88000;
  const monthlySavingsEvolution = dataset.monthlyHistory.map((pt) => {
    const tSav = Number(pt.investedTonyCents) / 100;
    const lSav = Number(pt.investedLoliCents) / 100;
    const cSav = tSav + lSav;
    cumSavingsReais = Math.round((cumSavingsReais + cSav) * 100) / 100;
    return {
      label: pt.shortLabel,
      tonySavedReais: tSav,
      loliSavedReais: lSav,
      combinedSavedReais: cSav,
      cumulativeSavingsReais: cumSavingsReais,
    };
  });

  // 2. Curva diaria de liquidez del ciclo
  const disposableAfterFixedAndSaving =
    totals.incomeBaseCents +
    totals.incomeExtraCltCents -
    totals.fixedExpenseCents -
    totals.investmentNetCents +
    totals.internalTransferNetCents;

  const scopedActiveTxs =
    scope === "hogar" ? activeCycleTxs : activeCycleTxs.filter((t) => t.memberRole === scope);

  const varSpendByDate = new Map<string, bigint>();
  for (const tx of scopedActiveTxs) {
    if (tx.flowKind === "VARIABLE_EXPENSE" || tx.flowKind === "INSTALLMENT") {
      const prev = varSpendByDate.get(tx.txDate) ?? 0n;
      const amt = tx.amountCents < 0n ? -tx.amountCents : tx.amountCents;
      varSpendByDate.set(tx.txDate, prev + amt);
    }
  }

  const burnCurve: BurnCurvePoint[] = [];
  let cumulativeVarCents = 0n;
  const avgDailyVarReais =
    cycleProg.dayIndex > 0 ? Number(totals.variableExpenseCents) / 100 / cycleProg.dayIndex : 0;
  const startPoolReais = Number(disposableAfterFixedAndSaving) / 100;

  for (let d = 1; d <= cycleProg.totalDays; d++) {
    const dateIso = addDaysIso(cycleProg.startDate, d - 1);
    const [, mm, dd] = dateIso.split("-");
    const dateLabel = `${dd}/${mm}`;
    const idealPaceReais = Math.max(
      0,
      Math.round((startPoolReais * (1 - (d - 1) / Math.max(1, cycleProg.totalDays - 1))) * 100) / 100
    );

    if (d <= cycleProg.dayIndex) {
      cumulativeVarCents += varSpendByDate.get(dateIso) ?? 0n;
      const remReais = Math.round(((Number(disposableAfterFixedAndSaving - cumulativeVarCents)) / 100) * 100) / 100;
      burnCurve.push({
        day: d,
        dateLabel,
        actualRemainingReais: remReais,
        projectedRemainingReais: d === cycleProg.dayIndex ? remReais : null,
        idealPaceReais,
      });
    } else {
      const currentRemReais = Number(totals.freeMarginCents) / 100;
      const proj = Math.max(
        0,
        Math.round((currentRemReais - avgDailyVarReais * (d - cycleProg.dayIndex)) * 100) / 100
      );
      burnCurve.push({
        day: d,
        dateLabel,
        actualRemainingReais: null,
        projectedRemainingReais: proj,
        idealPaceReais,
      });
    }
  }

  // 3. Resumen Económico
  const historySlice = (() => {
    if (economicPeriod === "semanal") return dataset.monthlyHistory.slice(-4);
    if (economicPeriod === "ciclo") return dataset.monthlyHistory.slice(-6);
    if (economicPeriod === "mensual") return dataset.monthlyHistory.slice(-8);
    if (economicPeriod === "trimestral") return dataset.monthlyHistory.slice(-9);
    return dataset.monthlyHistory;
  })();

  let cumIpcaFactor = 1.0;
  const economicSeries = historySlice.map((pt, idx) => {
    const inc =
      scope === "hogar"
        ? pt.incomeTonyCents + pt.incomeLoliCents + pt.extraCltTonyCents + pt.extraCltLoliCents
        : scope === "tony"
          ? pt.incomeTonyCents + pt.extraCltTonyCents
          : pt.incomeLoliCents + pt.extraCltLoliCents;
    const fix =
      scope === "hogar"
        ? pt.fixedTonyCents + pt.fixedLoliCents
        : scope === "tony"
          ? pt.fixedTonyCents
          : pt.fixedLoliCents;
    const vari =
      scope === "hogar"
        ? pt.variableTonyCents + pt.variableLoliCents
        : scope === "tony"
          ? pt.variableTonyCents
          : pt.variableLoliCents;
    const sav =
      scope === "hogar"
        ? pt.investedTonyCents + pt.investedLoliCents
        : scope === "tony"
          ? pt.investedTonyCents
          : pt.investedLoliCents;
    const nw =
      scope === "hogar"
        ? pt.netWorthTonyCents + pt.netWorthLoliCents
        : scope === "tony"
          ? pt.netWorthTonyCents
          : pt.netWorthLoliCents;

    if (idx > 0) {
      cumIpcaFactor *= 1 + pt.ipcaMonthlyBps / 10000;
    }
    const nominalReais = Number(nw) / 100;
    const realReais = Math.round((nominalReais / cumIpcaFactor) * 100) / 100;

    return {
      label: economicPeriod === "semanal" ? `Sem ${idx + 1}` : pt.shortLabel,
      incomeReais: Number(inc) / 100,
      fixedReais: Number(fix) / 100,
      variableReais: Number(vari) / 100,
      savedReais: Number(sav) / 100,
      nominalNetWorthReais: nominalReais,
      realNetWorthReais: realReais,
    };
  });

  const periodScale =
    economicPeriod === "semanal"
      ? { num: 1n, den: 4n, title: "Pulso Semanal Consolidado" }
      : economicPeriod === "ciclo"
        ? { num: 1n, den: 1n, title: "Ciclo Salarial 5º Día Útil" }
        : economicPeriod === "mensual"
          ? { num: 1n, den: 1n, title: "Mes Calendario Actual" }
          : economicPeriod === "trimestral"
            ? { num: 3n, den: 1n, title: "Balance Trimestral (Q4)" }
            : { num: 11n, den: 1n, title: "Acumulado Anual Feb–Dic 2026" };

  const pIncome = ((totals.incomeBaseCents + totals.incomeExtraCltCents) * periodScale.num) / periodScale.den;
  const pOutflow = ((totals.fixedExpenseCents + totals.variableExpenseCents) * periodScale.num) / periodScale.den;
  const pSaved = (totals.investmentNetCents * periodScale.num) / periodScale.den;
  const pHeadline = pIncome - pOutflow;

  const waterfall: WaterfallBarDto[] = [
    {
      key: "income",
      label: "Ingresos Netos",
      amount: toMoneyDto(totals.incomeBaseCents + totals.incomeExtraCltCents, true),
      kind: "inflow",
    },
    {
      key: "fixed",
      label: "Fijos",
      amount: toMoneyDto(-totals.fixedExpenseCents),
      kind: "outflow",
    },
    {
      key: "variable",
      label: "Variables",
      amount: toMoneyDto(-totals.variableExpenseCents),
      kind: "outflow",
    },
    {
      key: "invested",
      label: "Ahorro",
      amount: toMoneyDto(totals.investmentNetCents, true),
      kind: "saving",
    },
    {
      key: "margin",
      label: "Margen Libre",
      amount: toMoneyDto(totals.freeMarginCents, true),
      kind: "margin",
    },
  ];

  const heatmap: HeatmapCellDto[] = [];
  for (let i = 0; i < 35; i++) {
    const dateIso = addDaysIso(cycleProg.startDate, i);
    const [y, m, d] = dateIso.split("-").map(Number);
    const dt = new Date(Date.UTC(y!, m! - 1, d!));
    const utcDow = dt.getUTCDay();
    const dowMonFirst = utcDow === 0 ? 6 : utcDow - 1;
    const spendCents = varSpendByDate.get(dateIso) ?? 0n;
    const spendReais = Number(spendCents) / 100;
    const intensity: 0 | 1 | 2 | 3 | 4 =
      spendReais === 0 ? 0 : spendReais < 250 ? 1 : spendReais < 550 ? 2 : spendReais < 900 ? 3 : 4;
    heatmap.push({
      dateIso,
      dayOfMonth: d!,
      dow: dowMonFirst,
      weekRow: Math.floor(i / 7),
      spendReais,
      intensity,
    });
  }

  // 4. Presupuestos + Comparativa Individual vs Conjunto (Tony vs Loli) + Pasteles HomeBank
  const scopeBudgetFactorNum = scope === "hogar" ? 100n : scope === "tony" ? 62n : 38n;
  const budgetRows: BudgetRowDto[] = dataset.categories.map((cat) => {
    const limitCents = (cat.budgetLimitCents * scopeBudgetFactorNum) / 100n;
    const catExpenseTxs = activeCycleTxs.filter(
      (tx) =>
        tx.categorySlug === cat.slug &&
        (tx.flowKind === "FIXED_EXPENSE" ||
          tx.flowKind === "VARIABLE_EXPENSE" ||
          tx.flowKind === "INSTALLMENT")
    );
    const tonyCatCents = sumCents(
      catExpenseTxs
        .filter((t) => t.memberRole === "tony")
        .map((t) => (t.amountCents < 0n ? -t.amountCents : t.amountCents))
    );
    const loliCatCents = sumCents(
      catExpenseTxs
        .filter((t) => t.memberRole === "loli")
        .map((t) => (t.amountCents < 0n ? -t.amountCents : t.amountCents))
    );
    const pairCatTotal = tonyCatCents + loliCatCents;

    const spentCents =
      scope === "hogar" ? pairCatTotal : scope === "tony" ? tonyCatCents : loliCatCents;
    const remCents = limitCents - spentCents;
    const usedBps = ratioToBps(spentCents, limitCents);
    const status: "OPTIMO" | "ATENCION" | "EXCEDIDO" =
      usedBps > 10000
        ? "EXCEDIDO"
        : !cat.isFixed && usedBps > cycleProg.elapsedBps + 1800
          ? "ATENCION"
          : "OPTIMO";

    const tonySharePct = pairCatTotal > 0n ? Math.round(ratioToBps(tonyCatCents, pairCatTotal) / 100) : 0;
    const loliSharePct = pairCatTotal > 0n ? 100 - tonySharePct : 0;

    return {
      id: cat.id,
      slug: cat.slug,
      name: cat.name,
      isFixed: cat.isFixed,
      colorHex: cat.colorHex,
      baseLimitReais: Number(cat.budgetLimitCents) / 100,
      spent: toMoneyDto(spentCents),
      tonySpent: toMoneyDto(tonyCatCents),
      loliSpent: toMoneyDto(loliCatCents),
      tonySharePct,
      loliSharePct,
      limit: toMoneyDto(limitCents),
      remaining: toMoneyDto(remCents),
      usedBps,
      usedPctLabel: bpsToPctString(usedBps, 0),
      status,
    };
  });

  const expByDescMap = new Map<string, { cents: bigint; count: number }>();
  const incByDescMap = new Map<string, { cents: bigint; count: number }>();

  for (const tx of scopedActiveTxs) {
    if (tx.flowKind === "FIXED_EXPENSE" || tx.flowKind === "VARIABLE_EXPENSE" || tx.flowKind === "INSTALLMENT") {
      const amt = tx.amountCents < 0n ? -tx.amountCents : tx.amountCents;
      const prev = expByDescMap.get(tx.descriptionClean) ?? { cents: 0n, count: 0 };
      expByDescMap.set(tx.descriptionClean, { cents: prev.cents + amt, count: prev.count + 1 });
    } else if (tx.flowKind === "INCOME_BASE" || tx.flowKind === "INCOME_EXTRA_CLT") {
      if (tx.amountCents > 0n) {
        const prev = incByDescMap.get(tx.descriptionClean) ?? { cents: 0n, count: 0 };
        incByDescMap.set(tx.descriptionClean, { cents: prev.cents + tx.amountCents, count: prev.count + 1 });
      }
    }
  }

  const expensePieByDescription = buildPieSlices(
    Array.from(expByDescMap.entries()).map(([label, v]) => ({
      key: label,
      label,
      cents: v.cents,
      count: v.count,
    })),
    8
  );

  const expensePieByCategory = buildPieSlices(
    budgetRows.map((r) => ({
      key: r.slug,
      label: r.name,
      cents: BigInt(r.spent.cents),
      count: scopedActiveTxs.filter((t) => t.categorySlug === r.slug && t.amountCents < 0n).length,
      colorHex: r.colorHex,
    })),
    8
  );

  const incomePieByDescription = buildPieSlices(
    Array.from(incByDescMap.entries()).map(([label, v]) => ({
      key: label,
      label,
      cents: v.cents,
      count: v.count,
    })),
    8
  );

  const totalBudgetedCents = sumCents(dataset.categories.map((c) => (c.budgetLimitCents * scopeBudgetFactorNum) / 100n));
  const totalSpentBudgetCents = totals.fixedExpenseCents + totals.variableExpenseCents;
  const globalUsedBps = ratioToBps(totalSpentBudgetCents, totalBudgetedCents);

  const scopedActiveCards = dataset.cards.filter(
    (c) => c.hasCreditLine && c.totalLimitCents > 0n && (scope === "hogar" ? true : c.memberRole === scope)
  );
  const scopedInstallments =
    scope === "hogar"
      ? dataset.installmentPlans
      : dataset.installmentPlans.filter((p) => p.memberRole === scope);

  const ladder = buildInstallmentStaircase(
    scopedInstallments,
    dataset.activeCycleId,
    totals.incomeBaseCents > 0n ? totals.incomeBaseCents : 1850000n,
    12
  );

  const reliefLabel = ladder.bestReliefStep
    ? `+${centsToParts(ladder.bestReliefStep.freedDeltaCents).full}/mes libres en ${ladder.bestReliefStep.label}`
    : "Sin caídas de cuotas pendientes";

  // 5. Patrimonio y Ahorros
  const scopedConnections = (
    scope === "hogar" ? dataset.connections : dataset.connections.filter((c) => c.memberRole === scope)
  )
    .slice()
    .sort((a, b) => a.priorityRank - b.priorityRank || roleRank(a.memberRole) - roleRank(b.memberRole));

  const liquidCheckingCents = sumCents(scopedConnections.map((c) => c.checkingBalanceCents));
  const scopedInvestments =
    scope === "hogar" ? dataset.investments : dataset.investments.filter((i) => i.memberRole === scope);
  const investedNetCents = sumCents(scopedInvestments.map((i) => i.netCents));
  const netWorthCents = liquidCheckingCents + investedNetCents;

  let weightedCdiNum = 0n;
  for (const inv of scopedInvestments) {
    weightedCdiNum += inv.netCents * BigInt(inv.cdiEquivalentBps);
  }
  const avgCdiEqBps = investedNetCents > 0n ? Number(weightedCdiNum / investedNetCents) : 10000;
  const nominalPortfolioAnnualBps = Math.round((dataset.macro.cdiAnnualBps * avgCdiEqBps) / 10000);
  const realReturnBps = computeRealReturnBps(nominalPortfolioAnnualBps, dataset.macro.ipca12mBps);

  let cdiComp = 1.0;
  let ipcaComp = 1.0;
  const firstHist = dataset.monthlyHistory[0];
  const baseStartNwReais = firstHist
    ? Number(
        scope === "hogar"
          ? firstHist.netWorthTonyCents + firstHist.netWorthLoliCents
          : scope === "tony"
            ? firstHist.netWorthTonyCents
            : firstHist.netWorthLoliCents
      ) / 100
    : 0;

  let runningBench = baseStartNwReais;
  const wealthSeries = dataset.monthlyHistory.map((pt, idx) => {
    const nwCents =
      scope === "hogar"
        ? pt.netWorthTonyCents + pt.netWorthLoliCents
        : scope === "tony"
          ? pt.netWorthTonyCents
          : pt.netWorthLoliCents;
    const savCents =
      scope === "hogar"
        ? pt.investedTonyCents + pt.investedLoliCents
        : scope === "tony"
          ? pt.investedTonyCents
          : pt.investedLoliCents;

    if (idx > 0) {
      cdiComp = 1 + pt.cdiMonthlyBps / 10000;
      ipcaComp *= 1 + pt.ipcaMonthlyBps / 10000;
      runningBench = runningBench * cdiComp + Number(savCents) / 100;
    }

    const nom = Number(nwCents) / 100;
    return {
      label: pt.shortLabel,
      nominalReais: Math.round(nom * 100) / 100,
      realIpcaAdjustedReais: Math.round((nom / ipcaComp) * 100) / 100,
      cdiBenchmarkReais: Math.round(runningBench * 100) / 100,
    };
  });

  const classMap = new Map<string, bigint>();
  for (const inv of scopedInvestments) {
    classMap.set(inv.assetClass, (classMap.get(inv.assetClass) ?? 0n) + inv.netCents);
  }
  const allocation = Array.from(classMap.entries()).map(([cls, amt]) => {
    const meta = ASSET_CLASS_META[cls] ?? { label: cls, colorHex: "#94A3B8" };
    const shareBps = ratioToBps(amt, investedNetCents);
    return {
      assetClass: cls,
      label: meta.label,
      colorHex: meta.colorHex,
      amount: toMoneyDto(amt),
      shareBps,
      sharePctLabel: bpsToPctString(shareBps, 1),
    };
  });

  // 6. Scores CPF y Libro Mayor Open Finance
  const membersToEvaluate: ("tony" | "loli")[] = scope === "hogar" ? ["tony", "loli"] : [scope];
  const activeMemberScores = membersToEvaluate.map((role) => {
    const roleHistory = dataset.scoreHistory.filter((s) => s.memberRole === role);
    const curr = roleHistory[roleHistory.length - 1] ?? {
      cycleId: dataset.activeCycleId,
      memberRole: role,
      serasa: 0,
      spc: 0,
      positivo: 0,
    };
    const prev = roleHistory[roleHistory.length - 2];
    const evalRes = evaluateMemberCreditHealth(role, dataset.cards, 0n, curr, prev, 2240);
    return {
      memberRole: role,
      serasa: curr.serasa,
      spc: curr.spc,
      positivo: curr.positivo,
      serasaDelta: evalRes.serasaDelta,
      spcDelta: evalRes.spcDelta,
      positivoDelta: evalRes.positivoDelta,
      utilizationBps: evalRes.consolidatedUtilizationBps,
      utilizationLabel: bpsToPctString(evalRes.consolidatedUtilizationBps, 1),
      drivers: evalRes.drivers,
    };
  });

  const uniqueCycles = ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"];
  const trajectoryLabels = ["Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
  const trajectory = uniqueCycles.map((cid, idx) => {
    const rows = dataset.scoreHistory.filter(
      (s) => s.cycleId === cid && (scope === "hogar" ? true : s.memberRole === scope)
    );
    const avg = (fn: (r: (typeof rows)[number]) => number) =>
      Math.round(rows.reduce((acc, r) => acc + fn(r), 0) / Math.max(1, rows.length));
    return {
      cycleId: cid,
      label: trajectoryLabels[idx]!,
      serasa: avg((r) => r.serasa),
      spc: avg((r) => r.spc),
      positivo: avg((r) => r.positivo),
    };
  });

  const ledgerTxs = (
    scope === "hogar" ? enrichedAllTxs : enrichedAllTxs.filter((t) => t.memberRole === scope)
  )
    .slice()
    .sort((a, b) => b.txDate.localeCompare(a.txDate));

  // 7. IRPF 2026 (31/12)
  const irpfMembers: ("tony" | "loli")[] = scope === "hogar" ? ["tony", "loli"] : [scope];
  const irpfReports = irpfMembers.map((role) => {
    const rep = generateIrpfAnnualReport(2026, role, dataset.irpfPositions, dataset.irpfDeductibles);
    return {
      memberRole: role,
      exemptYields: toMoneyDto(rep.totalExemptYieldsCents),
      taxableExclusiveYields: toMoneyDto(rep.totalTaxableExclusiveYieldsCents),
      deductibleHealth: toMoneyDto(rep.deductibleHealthCents),
      deductibleEducation: toMoneyDto(rep.deductibleEducationCents),
      deductiblePgbl: toMoneyDto(rep.deductiblePgblCents),
      bensEDireitos: rep.bensEDireitos.map((row) => ({
        grupo: row.grupo,
        codigo: row.codigo,
        cnpjFonte: row.cnpjFonte,
        instituicao: row.instituicao,
        discriminacaoSugerida: row.discriminacaoSugerida,
        situacaoAnterior: toMoneyDto(row.situacao3112AnteriorCents),
        situacaoAtual: toMoneyDto(row.situacao3112AtualCents),
      })),
    };
  });

  const availableBanks = INSTITUTIONS_CATALOG.filter((inst) =>
    scope === "hogar" ? true : inst.allowedRoles.includes(scope)
  ).map((inst) => ({
    code: inst.code,
    shortName: inst.shortName,
    brandDotHex: inst.brandDotHex,
  }));

  const scopedOpenFinanceProducts = openFinanceProducts.filter((p) =>
    scope === "hogar" ? true : p.memberRole === scope
  );

  return {
    generatedAt: `${dataset.referenceDate}T06:31:00-03:00`,
    scope,
    economicPeriod,
    cycle: {
      cycleId: cycleProg.cycleId,
      startDate: cycleProg.startDate,
      endDate: cycleProg.endDate,
      nextPayDate: cycleProg.nextPayDate,
      dayIndex: cycleProg.dayIndex,
      totalDays: cycleProg.totalDays,
      remainingDays: cycleProg.remainingDays,
      elapsedBps: cycleProg.elapsedBps,
      elapsedPctLabel: bpsToPctString(cycleProg.elapsedBps, 0),
    },
    macro: {
      cdiAnnualLabel: bpsToPctString(dataset.macro.cdiAnnualBps, 2),
      selicAnnualLabel: bpsToPctString(dataset.macro.selicAnnualBps, 2),
      ipca12mLabel: bpsToPctString(dataset.macro.ipca12mBps, 2),
      realPortfolioReturnLabel: `+${bpsToPctString(realReturnBps, 2)}`,
      weightedPortfolioCdiEqLabel: `${bpsToPctString(avgCdiEqBps, 1)} CDI`,
    },
    coupleOverview: {
      totalMoney: {
        tony: toMoneyDto(totalMoneyTonyCents),
        loli: toMoneyDto(totalMoneyLoliCents),
        combined: toMoneyDto(totalMoneyCombinedCents),
      },
      activeChecking: {
        tony: toMoneyDto(checkingTonyCents),
        loli: toMoneyDto(checkingLoliCents),
        combined: toMoneyDto(checkingCombinedCents),
      },
      savings: {
        tony: toMoneyDto(savingsTonyCents),
        loli: toMoneyDto(savingsLoliCents),
        combined: toMoneyDto(savingsCombinedCents),
      },
      accountsTony: connsTony.map((c) => ({
        id: c.id,
        productId: c.accountProductId,
        institutionCode: c.institutionCode,
        shortName: c.shortName,
        accountName: c.accountName,
        brandDotHex: c.brandDotHex,
        balance: toMoneyDto(c.checkingBalanceCents),
      })),
      accountsLoli: connsLoli.map((c) => ({
        id: c.id,
        productId: c.accountProductId,
        institutionCode: c.institutionCode,
        shortName: c.shortName,
        accountName: c.accountName,
        brandDotHex: c.brandDotHex,
        balance: toMoneyDto(c.checkingBalanceCents),
      })),
      creditSummary: {
        tony: creditTonySummary,
        loli: creditLoliSummary,
        combined: creditCombinedSummary,
      },
      bankStackedBars,
      futureBills12m,
      activeInstallmentPlans,
      monthlySavingsEvolution,
    },
    pulse: {
      freeMargin: toMoneyDto(totals.freeMarginCents),
      dailySafeSpend: toMoneyDto(dailySafeCents),
      incomeBase: toMoneyDto(totals.incomeBaseCents),
      expectedIncomeBase: toMoneyDto(totals.expectedIncomeBaseCents),
      pendingIncomeBase: toMoneyDto(totals.pendingIncomeBaseCents),
      incomeExtraClt: toMoneyDto(totals.incomeExtraCltCents),
      fixedExpenses: toMoneyDto(totals.fixedExpenseCents),
      variableExpenses: toMoneyDto(totals.variableExpenseCents),
      investedNet: toMoneyDto(totals.investmentNetCents),
      internalTransferNet: toMoneyDto(totals.internalTransferNetCents, true),
      neutralizedBoletos: toMoneyDto(totals.neutralizedBoletoCents),
      savingsRateBps: totals.savingsRateBps,
      savingsRateLabel: bpsToPctString(totals.savingsRateBps, 1),
      receivedPayrollsCount: totals.receivedPayrollsCount,
      expectedPayrollsCount: totals.expectedPayrollsCount,
      payrollStatusLabel:
        totals.expectedPayrollsCount === 0
          ? "Renta Variable"
          : `${totals.receivedPayrollsCount}/${totals.expectedPayrollsCount} Fuentes`,
      payrollItems: dataset.payrollRules
        .filter((r) => (scope === "hogar" ? true : r.memberRole === scope))
        .map((r) => {
          const exec = totals.payrollExecutions.find((e) => e.id === r.id);
          const rec = exec ? exec.receivedCents : 0n;
          const del = exec ? exec.deltaCents : 0n;
          return {
            id: r.id,
            memberRole: r.memberRole,
            institutionCode: r.institutionCode,
            label: r.label,
            pattern: r.pattern,
            incomeMode: r.incomeMode ?? "VARIABLE",
            isActive: r.isActive !== false,
            expected: toMoneyDto(r.expectedCents),
            received: toMoneyDto(rec),
            delta: toMoneyDto(del, true),
            isAccredited: Boolean(exec?.isAccredited),
          };
        }),
      burnCurve,
    },
    economic: {
      periodTitle: periodScale.title,
      periodHeadline: toMoneyDto(pHeadline, true),
      periodIncome: toMoneyDto(pIncome),
      periodOutflow: toMoneyDto(pOutflow),
      periodSaved: toMoneyDto(pSaved),
      savingsRateLabel: bpsToPctString(totals.savingsRateBps, 1),
      series: economicSeries,
      waterfall,
      heatmap,
    },
    budgets: {
      totalBudgeted: toMoneyDto(totalBudgetedCents),
      totalSpent: toMoneyDto(totalSpentBudgetCents),
      globalUsedBps,
      globalUsedLabel: bpsToPctString(globalUsedBps, 1),
      rows: budgetRows,
      expensePieByDescription,
      expensePieByCategory,
      incomePieByDescription,
      cards: scopedActiveCards.map((c) => {
        const used = c.currentBillCents + c.futureInstallmentsCents;
        const uBps = ratioToBps(used, c.totalLimitCents);
        return {
          institutionCode: c.institutionCode,
          cardName: c.cardName,
          memberRole: c.memberRole,
          used: toMoneyDto(used),
          limit: toMoneyDto(c.totalLimitCents),
          utilizationBps: uBps,
          utilizationLabel: bpsToPctString(uBps, 1),
          paidInFull: c.paidInFull,
        };
      }),
      installments: {
        nextCycleCommitted: toMoneyDto(ladder.nextCycleCommittedCents),
        totalFutureRemaining: toMoneyDto(ladder.totalRemainingFutureCents),
        incomeCommitmentLabel: bpsToPctString(ladder.nextCycleIncomeCommitmentBps, 1),
        reliefLabel,
        steps: ladder.steps.map((s) => ({
          monthOffset: s.monthOffset,
          cycleId: s.cycleId,
          label: s.label,
          committedReais: Number(s.committedCents) / 100,
          freedDeltaReais: Number(s.freedDeltaCents) / 100,
          activeCount: s.activeCount,
        })),
      },
    },
    wealth: {
      netWorth: toMoneyDto(netWorthCents),
      liquidChecking: toMoneyDto(liquidCheckingCents),
      investedNet: toMoneyDto(investedNetCents),
      monthlyGain: toMoneyDto(totals.investmentNetCents + 124500n, true),
      realReturnLabel: `+${bpsToPctString(realReturnBps, 2)} ex-IPCA`,
      wealthSeries,
      allocation,
      positions: scopedInvestments.map((inv) => {
        const spreadBps = inv.cdiEquivalentBps - 10000;
        return {
          id: inv.id,
          memberRole: inv.memberRole,
          institutionCode: inv.institutionCode,
          name: inv.name,
          indexer: inv.indexer,
          netAmount: toMoneyDto(inv.netCents),
          cdiEqLabel: `${bpsToPctString(inv.cdiEquivalentBps, 0)} CDI`,
          spreadVsCdiBps: spreadBps,
          underperformingAlert: inv.cdiEquivalentBps < 9800,
          isTaxExempt: inv.isTaxExempt,
          liquidityDays: inv.liquidityDays,
        };
      }),
      goals: dataset.goals.map((g) => {
        const pBps = ratioToBps(g.currentCents, g.targetCents);
        return {
          id: g.id,
          name: g.name,
          current: toMoneyDto(g.currentCents),
          target: toMoneyDto(g.targetCents),
          progressBps: pBps,
          progressLabel: bpsToPctString(pBps, 1),
          targetDate: g.targetDate,
          isEmergencyFund: g.isEmergencyFund,
        };
      }),
      connections: scopedConnections.map((c) => ({
        id: c.id,
        memberRole: c.memberRole,
        institutionCode: c.institutionCode,
        shortName: c.shortName,
        brandDotHex: c.brandDotHex,
        priorityRank: c.priorityRank,
        syncLivePluggy: c.syncLivePluggy,
        balance: toMoneyDto(c.checkingBalanceCents),
        lastSyncedIso: c.lastSyncedIso,
      })),
    },
    credit: {
      activeMemberScores,
      trajectory,
      pixRules: dataset.pixRules.map((p) => ({ ...p })),
      availableBanks,
      openFinanceProducts: scopedOpenFinanceProducts,
      availableMonths,
      descriptionSuggestions,
      ledger: ledgerTxs.map((tx) => ({
        id: tx.id,
        cycleId: tx.cycleId,
        monthKey: tx.monthKey,
        txDate: tx.txDate,
        memberRole: tx.memberRole,
        institutionCode: tx.institutionCode,
        institutionShortName: tx.institutionShortName,
        brandDotHex: tx.brandDotHex,
        productId: tx.productId,
        productKind: tx.productKind,
        productLabel: tx.productLabel,
        descriptionRaw: tx.descriptionRaw,
        descriptionClean: tx.descriptionClean,
        categorySlug: tx.categorySlug,
        categoryName: tx.categoryName,
        flowKind: tx.flowKind,
        amount: toMoneyDto(tx.amountCents, tx.amountCents > 0n),
        installmentBadge:
          tx.installmentNum && tx.installmentTotal ? `${tx.installmentNum}/${tx.installmentTotal}` : null,
        needsReview: tx.needsReview,
        counterpartyHmac: tx.counterpartyHmac ?? null,
        counterpartyMasked: tx.counterpartyMasked ?? null,
      })),
    },
    irpf: {
      taxYear: 2026,
      reports: irpfReports,
    },
  };
}
