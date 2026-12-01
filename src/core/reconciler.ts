/**
 * Conciliador Contable Determinista para Brasil (Capa 1):
 * - Soporta fuentes de ingreso 100% dinámicas (1, 2, 3 o N entradas; fijas CLT, quincenales o variables).
 * - Neutraliza transferencias PIX/TED entre cuentas propias o entre Tony <-> Loli en vista Hogar.
 * - Neutraliza pagos de boleto de tarjeta de crédito para jamás duplicar consumos ya contados en factura.
 * - Separa ingresos ordinarios de ingresos extraordinarios CLT (13º salário, férias, PLR).
 * - Contabiliza aportes/rescates de inversión hacia la Tasa de Ahorro (nunca como gasto).
 */

import type { MemberRole } from "./institutions";
import { ratioToBps } from "./money";

export type FlowKind =
  | "INCOME_BASE"
  | "INCOME_EXTRA_CLT"
  | "FIXED_EXPENSE"
  | "VARIABLE_EXPENSE"
  | "INSTALLMENT"
  | "INTERNAL_TRANSFER"
  | "BILL_PAYMENT_NEUTRAL"
  | "INVESTMENT_FLOW";

export type ViewScope = "hogar" | "tony" | "loli";
export type IncomeMode = "FIXED_CLT" | "VARIABLE" | "BIWEEKLY";

export interface ReconcilableTx {
  id: string;
  memberRole: MemberRole;
  institutionCode: string;
  txDate: string;
  amountCents: bigint; // + entrada, - salida
  descriptionRaw: string;
  counterpartyHmac?: string | null;
  isCreditCardTx: boolean;
  installmentNum?: number | null;
  installmentTotal?: number | null;
  categoryIsFixed?: boolean;
  explicitFlowKind?: FlowKind;
  linkedPayrollId?: string | null;
}

export interface PayrollMatcher {
  id: string;
  memberRole: MemberRole;
  institutionCode: string;
  label: string;
  pattern: string;
  expectedCents: bigint;
  incomeMode?: IncomeMode;
  isActive?: boolean;
  effectiveFromCycle?: string;
}

export interface PayrollRuleExecution {
  id: string;
  memberRole: MemberRole;
  institutionCode: string;
  label: string;
  pattern: string;
  incomeMode: IncomeMode;
  expectedCents: bigint;
  receivedCents: bigint;
  deltaCents: bigint;
  isAccredited: boolean;
}

export interface ReconciledCycleTotals {
  scope: ViewScope;
  incomeBaseCents: bigint;
  expectedIncomeBaseCents: bigint;
  pendingIncomeBaseCents: bigint;
  incomeExtraCltCents: bigint;
  fixedExpenseCents: bigint;      // Positivo representando salida
  variableExpenseCents: bigint;   // Positivo representando salida (incluye cuotas del ciclo)
  investmentNetCents: bigint;     // Positivo = aporte neto al patrimonio
  internalTransferNetCents: bigint; // 0n en Hogar; +/- en vista individual
  neutralizedBoletoCents: bigint;
  freeMarginCents: bigint;
  savingsRateBps: number;
  receivedPayrollsCount: number;
  expectedPayrollsCount: number;
  payrollExecutions: PayrollRuleExecution[];
}

const EXTRA_CLT_REGEX = /\b(13\s*SAL|DECIMO\s*TERCEIRO|13O?\s*SALARIO|FERIAS|TERCO\s*CONSTITUCIONAL|PLR|PARTICIPACAO\s*LUCROS)\b/i;
const BILL_PAYMENT_REGEX = /\b(PAGTO\s*FATURA|PAGAMENTO\s*DE?\s*FATURA|PAGAMENTO\s*CARTAO|DEBITO\s*AUT.*FATURA|FATURA\s*CARTAO)\b/i;
const INVESTMENT_FLOW_REGEX = /\b(APLICACAO\s*(RDB|CDB|LCI|LCA|TESOURO|FUNDO)|CAIXINHA|RESGATE\s*(RDB|CDB|CAIXINHA)|GUARDAR\s*DINHEIRO|APORTE\s*CORRETORA)\b/i;

export function doesTxMatchPayrollRule(tx: ReconcilableTx, rule: PayrollMatcher): boolean {
  if (tx.linkedPayrollId && tx.linkedPayrollId === rule.id) return true;
  if (tx.memberRole !== rule.memberRole || tx.institutionCode !== rule.institutionCode) return false;
  const pat = rule.pattern.trim().toUpperCase();
  if (!pat) return false;
  return tx.descriptionRaw.toUpperCase().includes(pat);
}

export function classifyStructuralFlow(
  tx: ReconcilableTx,
  familyMemberHmacs: ReadonlySet<string>,
  payrollRules: readonly PayrollMatcher[]
): FlowKind {
  if (tx.explicitFlowKind) return tx.explicitFlowKind;

  const descUpper = tx.descriptionRaw.toUpperCase();

  // 1. Transferencia entre los CPFs familiares (Tony <-> Loli o entre mis propios bancos)
  if (tx.counterpartyHmac && familyMemberHmacs.has(tx.counterpartyHmac)) {
    return "INTERNAL_TRANSFER";
  }

  // 2. Pago de boleto de factura desde cuenta corriente -> Neutro
  if (!tx.isCreditCardTx && tx.amountCents < 0n && BILL_PAYMENT_REGEX.test(descUpper)) {
    return "BILL_PAYMENT_NEUTRAL";
  }

  // 3. Flujo hacia/desde inversiones (Caixinhas, CDB, Tesouro, LCI/LCA)
  if (!tx.isCreditCardTx && INVESTMENT_FLOW_REGEX.test(descUpper)) {
    return "INVESTMENT_FLOW";
  }

  // 4. Ingresos laborales extraordinarios CLT (13º salário, férias + 1/3, PLR)
  if (tx.amountCents > 0n && EXTRA_CLT_REGEX.test(descUpper)) {
    return "INCOME_EXTRA_CLT";
  }

  // 5. Ingresos ordinarios (fijos o variables)
  if (tx.amountCents > 0n) {
    const activeRules = payrollRules.filter((r) => r.isActive !== false);
    const matchedRule = activeRules.find((r) => doesTxMatchPayrollRule(tx, r));
    if (matchedRule || /\b(SALARIO|CREDITO\s*SALARIO|FOLHA\s*PAGAMENTO|VENCIMENTOS|PROVENTOS|HONORARIOS)\b/i.test(descUpper)) {
      return "INCOME_BASE";
    }
    return "INCOME_BASE";
  }

  // 6. Compras parceladas en tarjeta
  if (tx.isCreditCardTx && tx.installmentTotal && tx.installmentTotal > 1) {
    return "INSTALLMENT";
  }

  // 7. Gasto fijo vs variable
  return tx.categoryIsFixed ? "FIXED_EXPENSE" : "VARIABLE_EXPENSE";
}

export function aggregateCycleTotals(
  transactions: readonly (ReconcilableTx & { flowKind: FlowKind })[],
  scope: ViewScope,
  payrollRules: readonly PayrollMatcher[]
): ReconciledCycleTotals {
  const scopedTxs =
    scope === "hogar"
      ? transactions
      : transactions.filter((t) => t.memberRole === scope);

  const activePayrolls = payrollRules.filter((r) => r.isActive !== false);
  const scopedPayrolls =
    scope === "hogar"
      ? activePayrolls
      : activePayrolls.filter((r) => r.memberRole === scope);

  let incomeBaseCents = 0n;
  let incomeExtraCltCents = 0n;
  let fixedExpenseCents = 0n;
  let variableExpenseCents = 0n;
  let investmentNetCents = 0n;
  let internalTransferNetCents = 0n;
  let neutralizedBoletoCents = 0n;

  for (const tx of scopedTxs) {
    switch (tx.flowKind) {
      case "INCOME_BASE":
        if (tx.amountCents > 0n) incomeBaseCents += tx.amountCents;
        break;
      case "INCOME_EXTRA_CLT":
        if (tx.amountCents > 0n) incomeExtraCltCents += tx.amountCents;
        break;
      case "FIXED_EXPENSE":
        fixedExpenseCents += tx.amountCents < 0n ? -tx.amountCents : tx.amountCents;
        break;
      case "VARIABLE_EXPENSE":
      case "INSTALLMENT":
        variableExpenseCents += tx.amountCents < 0n ? -tx.amountCents : tx.amountCents;
        break;
      case "INVESTMENT_FLOW":
        investmentNetCents -= tx.amountCents;
        break;
      case "INTERNAL_TRANSFER":
        if (scope !== "hogar") {
          internalTransferNetCents += tx.amountCents;
        }
        break;
      case "BILL_PAYMENT_NEUTRAL":
        neutralizedBoletoCents += tx.amountCents < 0n ? -tx.amountCents : tx.amountCents;
        break;
    }
  }

  let expectedIncomeBaseCents = 0n;
  let pendingIncomeBaseCents = 0n;
  let receivedPayrollsCount = 0;
  const payrollExecutions: PayrollRuleExecution[] = [];

  for (const rule of scopedPayrolls) {
    expectedIncomeBaseCents += rule.expectedCents;
    let ruleReceived = 0n;
    for (const tx of scopedTxs) {
      if (tx.flowKind === "INCOME_BASE" && tx.amountCents > 0n && doesTxMatchPayrollRule(tx, rule)) {
        ruleReceived += tx.amountCents;
      }
    }
    const isAccredited = ruleReceived > 0n;
    if (isAccredited) {
      receivedPayrollsCount += 1;
    } else {
      pendingIncomeBaseCents += rule.expectedCents;
    }

    payrollExecutions.push({
      id: rule.id,
      memberRole: rule.memberRole,
      institutionCode: rule.institutionCode,
      label: rule.label,
      pattern: rule.pattern,
      incomeMode: rule.incomeMode ?? "FIXED_CLT",
      expectedCents: rule.expectedCents,
      receivedCents: ruleReceived,
      deltaCents: isAccredited ? ruleReceived - rule.expectedCents : 0n,
      isAccredited,
    });
  }

  const totalAvailableIncome = incomeBaseCents + incomeExtraCltCents;
  const freeMarginCents =
    totalAvailableIncome -
    fixedExpenseCents -
    variableExpenseCents -
    investmentNetCents +
    (scope === "hogar" ? 0n : internalTransferNetCents);

  const denominatorIncome =
    incomeBaseCents > 0n
      ? incomeBaseCents
      : expectedIncomeBaseCents > 0n
        ? expectedIncomeBaseCents
        : totalAvailableIncome;
  const savingsRateBps = ratioToBps(investmentNetCents, denominatorIncome);

  return {
    scope,
    incomeBaseCents,
    expectedIncomeBaseCents,
    pendingIncomeBaseCents,
    incomeExtraCltCents,
    fixedExpenseCents,
    variableExpenseCents,
    investmentNetCents,
    internalTransferNetCents: scope === "hogar" ? 0n : internalTransferNetCents,
    neutralizedBoletoCents,
    freeMarginCents,
    savingsRateBps,
    receivedPayrollsCount,
    expectedPayrollsCount: scopedPayrolls.length,
    payrollExecutions,
  };
}
