/**
 * Almacén Reactivo del Servidor para Domus (Tony y Loli):
 * - Salarios y fuentes de ingreso 100% dinámicas.
 * - Presupuestos creables, modificables y eliminables libremente.
 * - Memoria automática e interactiva de descripciones (1 clic en Extractos recuerda descripción + categoría).
 * - Reglas PIX HMAC-SHA256, 3 Scores CPF mensuales e importación universal OFX/CSV.
 */

import { resolveActiveCycleForDate } from "../../core/calendar-clt";
import {
  createCanonicalDomusDataset,
  normalizeRawSignature,
  type CategoryRecord,
  type DomusDataset,
  type PixRuleRecord,
} from "../../core/demo-dataset";
import { getInstitutionByCode, type MemberRole } from "../../core/institutions";
import { brlToCents } from "../../core/money";
import type { FlowKind, IncomeMode, PayrollMatcher, ViewScope } from "../../core/reconciler";
import { buildDashboardSnapshot, type DashboardSnapshot, type EconomicPeriod } from "../../core/snapshot-builder";
import type { NormalizedSyncBatch } from "../connectors/pluggy-client";
import { parseCsvStatement, parseOfxStatement } from "../importers/ofx-csv-importer";

let singletonDataset: DomusDataset | null = null;

function createCleanProductionDataset(): DomusDataset {
  const todayIso = new Date().toISOString().slice(0, 10);
  const cycleId = resolveActiveCycleForDate(todayIso).cycleId;
  return {
    referenceDate: todayIso,
    activeCycleId: cycleId,
    familyMemberHmacs: new Set<string>(),
    macro: {
      cdiAnnualBps: 1165,
      selicAnnualBps: 1175,
      ipca12mBps: 458,
    },
    categories: [
      { id: "cat-vivienda", slug: "vivienda", name: "Vivienda y Condominio", isFixed: true, irpfDeductibleType: "NONE", budgetLimitCents: 0n, colorHex: "#24493A" },
      { id: "cat-mercado", slug: "mercado", name: "Supermercado y Hogar", isFixed: false, irpfDeductibleType: "NONE", budgetLimitCents: 0n, colorHex: "#2D6359" },
      { id: "cat-transporte", slug: "transporte", name: "Movilidad", isFixed: false, irpfDeductibleType: "NONE", budgetLimitCents: 0n, colorHex: "#86591A" },
      { id: "cat-salud", slug: "salud", name: "Salud y Farmacia", isFixed: false, irpfDeductibleType: "HEALTH", budgetLimitCents: 0n, colorHex: "#A1442F" },
      { id: "cat-servicios", slug: "servicios", name: "Servicios y General", isFixed: true, irpfDeductibleType: "NONE", budgetLimitCents: 0n, colorHex: "#5F5A53" },
    ],
    payrollRules: [],
    pixRules: [],
    descriptionMemory: [],
    connections: [],
    cards: [],
    installmentPlans: [],
    investments: [],
    goals: [],
    scoreHistory: [],
    monthlyHistory: [],
    irpfPositions: [],
    irpfDeductibles: [],
    transactions: [],
  };
}

export function getRuntimeDataset(): DomusDataset {
  if (!singletonDataset) {
    const isProductionClean = Boolean(process.env.DATABASE_URL?.trim());
    singletonDataset = isProductionClean
      ? createCleanProductionDataset()
      : createCanonicalDomusDataset();
  }
  return singletonDataset;
}

export function ingestPluggySyncBatch(batch: NormalizedSyncBatch): {
  accountsSynced: number;
  transactionsSynced: number;
  investmentsSynced: number;
} {
  const ds = getRuntimeDataset();
  const inst = getInstitutionByCode(batch.institutionCode);
  const nowIso = new Date().toISOString();

  let accountsSynced = 0;
  for (const acc of batch.accounts) {
    if (acc.accountType === "CREDIT_CARD") {
      const cardId = `card-${batch.memberRole}-${batch.institutionCode.toLowerCase()}-${acc.pluggyAccountId.slice(0, 6)}`;
      const usedCents = acc.creditLimitCents > acc.availableLimitCents ? acc.creditLimitCents - acc.availableLimitCents : 0n;
      const idx = ds.cards.findIndex((c) => c.productId === cardId);
      const cardEntry = {
        productId: cardId,
        institutionCode: batch.institutionCode,
        institutionShortName: inst?.shortName ?? batch.institutionCode,
        brandDotHex: inst?.brandDotHex ?? "#24493A",
        cardName: acc.name,
        memberRole: batch.memberRole,
        hasCreditLine: acc.creditLimitCents > 0n,
        currentBillCents: usedCents,
        futureInstallmentsCents: 0n,
        usedLimitCents: usedCents,
        totalLimitCents: acc.creditLimitCents,
        paidInFull: true,
        hasRotativoCharges: false,
      };
      if (idx >= 0) ds.cards[idx] = cardEntry;
      else ds.cards.push(cardEntry);
    } else {
      const connId = `conn-${batch.memberRole}-${batch.institutionCode.toLowerCase()}-${acc.pluggyAccountId.slice(0, 6)}`;
      const idx = ds.connections.findIndex((c) => c.id === connId);
      const connEntry = {
        id: connId,
        accountProductId: `acc-${batch.memberRole}-${batch.institutionCode.toLowerCase()}`,
        accountName: acc.name,
        accountSubtype: (acc.accountType === "SAVINGS" ? "SAVINGS" : acc.accountType === "PAYMENT" ? "PAYMENT" : "CHECKING") as "CHECKING" | "PAYMENT" | "SAVINGS",
        memberRole: batch.memberRole,
        institutionCode: batch.institutionCode as "NU" | "BB" | "SAN" | "CAIXA" | "INTER" | "BEMOL" | "STONE",
        institutionName: inst?.name ?? batch.institutionCode,
        shortName: inst?.shortName ?? batch.institutionCode,
        cnpj: inst?.cnpj ?? "",
        brandDotHex: inst?.brandDotHex ?? "#24493A",
        priorityRank: inst?.priorityRank ?? 10,
        syncLivePluggy: true,
        checkingBalanceCents: acc.balanceCents,
        lastSyncedIso: nowIso,
      };
      if (idx >= 0) ds.connections[idx] = connEntry;
      else ds.connections.push(connEntry);
    }
    accountsSynced += 1;
  }

  let investmentsSynced = 0;
  for (const inv of batch.investments) {
    const invId = `inv-${inv.pluggyInvId}`;
    const idx = ds.investments.findIndex((i) => i.id === invId);
    const invEntry = {
      id: invId,
      memberRole: batch.memberRole,
      institutionCode: (["NU", "BB", "SAN", "INTER"].includes(batch.institutionCode)
        ? batch.institutionCode
        : "NU") as "NU" | "BB" | "SAN" | "INTER",
      name: inv.name,
      assetClass: "CDI_LIQUID" as const,
      indexer: "CDI" as const,
      grossCents: inv.grossCents,
      netCents: inv.netCents,
      rateBps: inv.rateBps || 10000,
      cdiEquivalentBps: inv.rateBps || 10000,
      adminFeeBps: 0,
      isTaxExempt: false,
      liquidityDays: 0,
      goalId: null,
    };
    if (idx >= 0) ds.investments[idx] = invEntry;
    else ds.investments.push(invEntry);
    investmentsSynced += 1;
  }

  const existingTxIds = new Set(ds.transactions.map((t) => t.id));
  let transactionsSynced = 0;
  for (const tx of batch.transactions) {
    if (existingTxIds.has(tx.pluggyTxId)) continue;
    existingTxIds.add(tx.pluggyTxId);
    const cycleId = resolveActiveCycleForDate(tx.txDate).cycleId;
    ds.transactions.push({
      id: tx.pluggyTxId,
      cycleId,
      txDate: tx.txDate,
      memberRole: batch.memberRole,
      institutionCode: batch.institutionCode as "NU" | "BB" | "SAN" | "CAIXA" | "INTER" | "BEMOL" | "STONE",
      productId: `acc-${batch.memberRole}-${batch.institutionCode.toLowerCase()}`,
      descriptionRaw: tx.descriptionRaw,
      descriptionClean: tx.descriptionRaw,
      categorySlug: "servicios",
      amountCents: tx.amountCents,
      isCreditCardTx: Boolean(tx.installmentTotal),
      installmentNum: tx.installmentNum,
      installmentTotal: tx.installmentTotal,
    });
    transactionsSynced += 1;
  }

  return { accountsSynced, transactionsSynced, investmentsSynced };
}

export function getSnapshotForRequest(
  scope: ViewScope = "hogar",
  period: EconomicPeriod = "ciclo"
): DashboardSnapshot {
  return buildDashboardSnapshot(getRuntimeDataset(), scope, period);
}

export function upsertPayrollRuleAndCycleAmount(params: {
  id?: string;
  memberRole: MemberRole;
  institutionCode: "NU" | "BB" | "SAN" | "CAIXA" | "INTER" | "BEMOL" | "STONE";
  label: string;
  pattern?: string;
  expectedReais: number | string;
  creditedThisCycleReais?: number | string | null;
  incomeMode?: IncomeMode;
  isActive?: boolean;
}): PayrollMatcher {
  const ds = getRuntimeDataset();
  const ruleId = params.id?.trim() || `pay-${Date.now()}`;
  const expectedCents = brlToCents(params.expectedReais);
  const cleanLabel = params.label.trim() || "Ingreso Mensual";
  const cleanPattern = (params.pattern?.trim() || cleanLabel).toUpperCase();

  const existingIdx = ds.payrollRules.findIndex((r) => r.id === ruleId);
  const updatedRule: PayrollMatcher = {
    id: ruleId,
    memberRole: params.memberRole,
    institutionCode: params.institutionCode,
    label: cleanLabel,
    pattern: cleanPattern,
    expectedCents,
    incomeMode: params.incomeMode ?? "VARIABLE",
    isActive: params.isActive !== false,
    effectiveFromCycle: ds.activeCycleId,
  };

  if (existingIdx >= 0) {
    ds.payrollRules[existingIdx] = updatedRule;
  } else {
    ds.payrollRules.push(updatedRule);
  }

  if (params.creditedThisCycleReais !== undefined && params.creditedThisCycleReais !== null) {
    const creditedCents = brlToCents(params.creditedThisCycleReais);
    const txIdx = ds.transactions.findIndex(
      (t) => t.cycleId === ds.activeCycleId && t.linkedPayrollId === ruleId
    );

    if (creditedCents <= 0n || updatedRule.isActive === false) {
      if (txIdx >= 0) {
        ds.transactions.splice(txIdx, 1);
      }
    } else if (txIdx >= 0) {
      ds.transactions[txIdx] = {
        ...ds.transactions[txIdx]!,
        memberRole: params.memberRole,
        institutionCode: params.institutionCode,
        descriptionRaw: `${cleanPattern} CICLO`,
        descriptionClean: cleanLabel,
        amountCents: creditedCents,
        explicitFlowKind: "INCOME_BASE",
      };
    } else {
      const cycleWin = resolveActiveCycleForDate(ds.referenceDate);
      ds.transactions.unshift({
        id: `tx-pay-${ruleId}-${ds.activeCycleId}`,
        cycleId: ds.activeCycleId,
        txDate: cycleWin.startDate,
        memberRole: params.memberRole,
        institutionCode: params.institutionCode,
        productId: `acc-${params.memberRole}-${params.institutionCode.toLowerCase()}`,
        descriptionRaw: `${cleanPattern} CICLO`,
        descriptionClean: cleanLabel,
        categorySlug: "servicios",
        amountCents: creditedCents,
        isCreditCardTx: false,
        explicitFlowKind: "INCOME_BASE",
        linkedPayrollId: ruleId,
      });
    }
  }

  return updatedRule;
}

export function deletePayrollRule(ruleId: string, removeCycleTx = true): void {
  const ds = getRuntimeDataset();
  ds.payrollRules = ds.payrollRules.filter((r) => r.id !== ruleId);
  if (removeCycleTx) {
    ds.transactions = ds.transactions.filter(
      (t) => !(t.cycleId === ds.activeCycleId && t.linkedPayrollId === ruleId)
    );
  }
}

export function upsertBudgetCategory(params: {
  slug?: string;
  name: string;
  limitReais: number | string;
  isFixed?: boolean;
  colorHex?: string;
}): CategoryRecord {
  const ds = getRuntimeDataset();
  const cleanName = params.name.trim();
  const slug =
    params.slug?.trim() ||
    cleanName
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") ||
    `cat-${Date.now()}`;

  const limitCents = brlToCents(params.limitReais);
  const existingIdx = ds.categories.findIndex((c) => c.slug === slug);

  if (existingIdx >= 0) {
    const prev = ds.categories[existingIdx]!;
    const updated: CategoryRecord = {
      ...prev,
      name: cleanName || prev.name,
      budgetLimitCents: limitCents,
      isFixed: params.isFixed ?? prev.isFixed,
      colorHex: params.colorHex ?? prev.colorHex,
    };
    ds.categories[existingIdx] = updated;
    return updated;
  }

  const created: CategoryRecord = {
    id: `cat-${slug}`,
    slug,
    name: cleanName,
    isFixed: Boolean(params.isFixed),
    irpfDeductibleType: "NONE",
    budgetLimitCents: limitCents,
    colorHex: params.colorHex ?? "#34D399",
  };
  ds.categories.push(created);
  return created;
}

export function updateCategoryBudgetLimits(limits: { slug: string; limitReais: number | string }[]): void {
  for (const item of limits) {
    const ds = getRuntimeDataset();
    const existing = ds.categories.find((c) => c.slug === item.slug);
    if (existing) {
      existing.budgetLimitCents = brlToCents(item.limitReais);
    }
  }
}

export function deleteBudgetCategory(slug: string): void {
  const ds = getRuntimeDataset();
  if (ds.categories.length <= 1) return;
  const fallbackSlug = ds.categories.find((c) => c.slug !== slug)?.slug ?? "servicios";
  ds.categories = ds.categories.filter((c) => c.slug !== slug);
  for (const tx of ds.transactions) {
    if (tx.categorySlug === slug) {
      tx.categorySlug = fallbackSlug;
    }
  }
}

/**
 * Cambia con 1 clic la descripción limpia (y opcionalmente categoría) de un movimiento en Extractos
 * y guarda la regla en `descriptionMemory` para recordar automáticamente futuras ocurrencias iguales.
 */
export function renameTransactionAndRemember(params: {
  txId: string;
  newDescription: string;
  categorySlug?: string;
  rememberRule?: boolean;
}): void {
  const ds = getRuntimeDataset();
  const clean = params.newDescription.trim();
  if (!clean) return;

  const target = ds.transactions.find((t) => t.id === params.txId);
  if (!target) return;

  const nextCat = params.categorySlug?.trim() || target.categorySlug;
  target.descriptionClean = clean;
  target.categorySlug = nextCat;
  target.needsReview = false;

  if (params.rememberRule !== false) {
    const key = target.counterpartyHmac || normalizeRawSignature(target.descriptionRaw);
    if (key) {
      const idx = ds.descriptionMemory.findIndex((m) => m.matchKey === key);
      const memEntry = {
        id: idx >= 0 ? ds.descriptionMemory[idx]!.id : `dm-${Date.now()}`,
        matchKey: key,
        descriptionClean: clean,
        categorySlug: nextCat,
        isAutoLearned: false,
      };
      if (idx >= 0) {
        ds.descriptionMemory[idx] = memEntry;
      } else {
        ds.descriptionMemory.unshift(memEntry);
      }

      // Retro-aplica a todos los movimientos con el mismo origen/texto crudo
      const sig = normalizeRawSignature(target.descriptionRaw);
      for (const tx of ds.transactions) {
        if (
          (target.counterpartyHmac && tx.counterpartyHmac === target.counterpartyHmac) ||
          (sig && normalizeRawSignature(tx.descriptionRaw) === sig)
        ) {
          tx.descriptionClean = clean;
          tx.categorySlug = nextCat;
          tx.needsReview = false;
        }
      }
    }
  }
}

export function createManualTransaction(params: {
  txDate?: string;
  memberRole: MemberRole;
  institutionCode: "NU" | "BB" | "SAN" | "CAIXA" | "INTER" | "BEMOL" | "STONE";
  description: string;
  categorySlug: string;
  amountReais: number | string;
  flowKind: FlowKind;
}): void {
  const ds = getRuntimeDataset();
  const dateIso = params.txDate?.trim() || ds.referenceDate;
  const cycleId = resolveActiveCycleForDate(dateIso).cycleId;
  const rawCents = brlToCents(params.amountReais);
  const absCents = rawCents < 0n ? -rawCents : rawCents;

  const isInflow = params.flowKind === "INCOME_BASE" || params.flowKind === "INCOME_EXTRA_CLT";
  const signedCents = isInflow ? absCents : -absCents;
  const cleanDesc = params.description.trim();

  ds.transactions.unshift({
    id: `tx-manual-${Date.now()}`,
    cycleId,
    txDate: dateIso,
    memberRole: params.memberRole,
    institutionCode: params.institutionCode,
    productId: `acc-${params.memberRole}-${params.institutionCode.toLowerCase()}`,
    descriptionRaw: cleanDesc.toUpperCase(),
    descriptionClean: cleanDesc,
    categorySlug: params.categorySlug || "servicios",
    amountCents: signedCents,
    isCreditCardTx: false,
    explicitFlowKind: params.flowKind,
  });

  // Registra automáticamente la descripción en la memoria de sugerencias
  const sig = normalizeRawSignature(cleanDesc);
  if (sig && !ds.descriptionMemory.some((m) => m.matchKey === sig)) {
    ds.descriptionMemory.push({
      id: `dm-auto-${Date.now()}`,
      matchKey: sig,
      descriptionClean: cleanDesc,
      categorySlug: params.categorySlug || "servicios",
      flowKind: params.flowKind,
      isAutoLearned: true,
    });
  }
}

export function deleteTransactionById(txId: string): void {
  const ds = getRuntimeDataset();
  ds.transactions = ds.transactions.filter((t) => t.id !== txId);
}

export function upsertPixMemoryRule(params: {
  counterpartyHmac: string;
  displayAlias: string;
  maskedDoc: string;
  categorySlug: string;
  flowKind: "FIXED_EXPENSE" | "VARIABLE_EXPENSE" | "INTERNAL_TRANSFER";
}): PixRuleRecord {
  const ds = getRuntimeDataset();
  const existingIdx = ds.pixRules.findIndex((r) => r.counterpartyHmac === params.counterpartyHmac);

  const record: PixRuleRecord = {
    id: existingIdx >= 0 ? ds.pixRules[existingIdx]!.id : `pix-${Date.now()}`,
    counterpartyHmac: params.counterpartyHmac,
    displayAlias: params.displayAlias.trim(),
    maskedDoc: params.maskedDoc || "***.***.***-**",
    categorySlug: params.categorySlug,
    flowKind: params.flowKind,
    hitCount: existingIdx >= 0 ? ds.pixRules[existingIdx]!.hitCount + 1 : 1,
  };

  if (existingIdx >= 0) {
    ds.pixRules[existingIdx] = record;
  } else {
    ds.pixRules.unshift(record);
  }

  for (const tx of ds.transactions) {
    if (tx.counterpartyHmac === params.counterpartyHmac) {
      tx.categorySlug = params.categorySlug;
      tx.descriptionClean = params.displayAlias.trim();
      tx.explicitFlowKind = params.flowKind;
      tx.needsReview = false;
    }
  }

  return record;
}

export function recordMonthlyThreeScores(params: {
  cycleId: string;
  memberRole: MemberRole;
  serasa: number;
  spc: number;
  positivo: number;
}): void {
  const ds = getRuntimeDataset();
  const clamp = (n: number) => Math.max(0, Math.min(1000, Math.round(n)));
  const idx = ds.scoreHistory.findIndex(
    (s) => s.cycleId === params.cycleId && s.memberRole === params.memberRole
  );
  const entry = {
    cycleId: params.cycleId,
    memberRole: params.memberRole,
    serasa: clamp(params.serasa),
    spc: clamp(params.spc),
    positivo: clamp(params.positivo),
  };
  if (idx >= 0) {
    ds.scoreHistory[idx] = entry;
  } else {
    ds.scoreHistory.push(entry);
  }
}

export function ingestHistoricalStatementFile(params: {
  format: "OFX" | "CSV";
  content: string;
  institutionCode: "NU" | "BB" | "SAN" | "CAIXA" | "INTER" | "BEMOL" | "STONE";
  memberRole: MemberRole;
}): { importedCount: number; skippedDuplicates: number } {
  const ds = getRuntimeDataset();
  const parsed =
    params.format === "OFX"
      ? parseOfxStatement({
          ofxContent: params.content,
          institutionCode: params.institutionCode,
          memberRole: params.memberRole,
        })
      : parseCsvStatement({
          csvContent: params.content,
          institutionCode: params.institutionCode,
          memberRole: params.memberRole,
        });

  const existingIds = new Set(ds.transactions.map((t) => t.id));
  let importedCount = 0;
  let skippedDuplicates = 0;

  for (const row of parsed) {
    if (existingIds.has(row.externalId)) {
      skippedDuplicates += 1;
      continue;
    }
    existingIds.add(row.externalId);
    ds.transactions.push({
      id: row.externalId,
      cycleId: row.cycleId,
      txDate: row.txDate,
      memberRole: row.memberRole,
      institutionCode: row.institutionCode,
      productId: `acc-${row.memberRole}-${row.institutionCode.toLowerCase()}`,
      descriptionRaw: row.descriptionRaw,
      descriptionClean: row.descriptionRaw,
      categorySlug: "servicios",
      amountCents: row.amountCents,
      isCreditCardTx: false,
    });

    // Memoriza también las descripciones entrantes para que estén disponibles en el autocompletado
    const sig = normalizeRawSignature(row.descriptionRaw);
    if (sig && !ds.descriptionMemory.some((m) => m.matchKey === sig)) {
      ds.descriptionMemory.push({
        id: `dm-imp-${row.externalId.slice(-8)}`,
        matchKey: sig,
        descriptionClean: row.descriptionRaw,
        categorySlug: "servicios",
        isAutoLearned: true,
      });
    }

    importedCount += 1;
  }

  return { importedCount, skippedDuplicates };
}
