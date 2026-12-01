/**
 * Dataset Financiero Compatible con Open Finance Brasil para Tony y Loli (BRL R$):
 * Estructura jerárquica oficial:
 *   Titular (tony | loli)
 *     -> Institución (NU | BB | SAN | INTER | CAIXA | BEMOL | STONE)
 *       -> Productos Financieros:
 *            1) Cuentas Activas (CHECKING / SAVINGS / PAYMENT)
 *            2) Tarjetas de Crédito (Límite aprobado, Factura este mes, Cuotas próximos meses y estado gris "Sin crédito")
 *            3) Ahorros e Inversiones (Caixinhas RDB, LCI, Tesouro IPCA+, CDB, FIIs)
 */

import type { MemberRole } from "./institutions";
import type { FlowKind, PayrollMatcher } from "./reconciler";
import type { ActiveInstallmentPlan } from "./installments";
import type { CardUtilizationInput, ScoreReading } from "./credit-health";
import type { IrpfDeductiblePayment, IrpfPositionSnapshot } from "./irpf-engine";

export interface CategoryRecord {
  id: string;
  slug: string;
  name: string;
  isFixed: boolean;
  irpfDeductibleType: "NONE" | "HEALTH" | "EDUCATION" | "PGBL";
  budgetLimitCents: bigint;
  colorHex: string;
}

export interface ConnectionRecord {
  id: string;
  accountProductId: string;
  accountName: string;
  accountSubtype: "CHECKING" | "PAYMENT" | "SAVINGS";
  memberRole: MemberRole;
  institutionCode: "NU" | "BB" | "SAN" | "CAIXA" | "INTER" | "BEMOL" | "STONE";
  institutionName: string;
  shortName: string;
  cnpj: string;
  brandDotHex: string;
  priorityRank: number;
  syncLivePluggy: boolean;
  checkingBalanceCents: bigint;
  lastSyncedIso: string;
}

export interface TransactionRecord {
  id: string;
  cycleId: string;
  txDate: string;
  memberRole: MemberRole;
  institutionCode: "NU" | "BB" | "SAN" | "CAIXA" | "INTER" | "BEMOL" | "STONE";
  productId: string; // Vincula en jerarquía Open Finance a la Cuenta o Tarjeta exacta
  descriptionRaw: string;
  descriptionClean: string;
  categorySlug: string;
  amountCents: bigint; // + ingreso, - compra/pago
  isCreditCardTx: boolean;
  installmentNum?: number | null;
  installmentTotal?: number | null;
  counterpartyHmac?: string | null;
  counterpartyMasked?: string | null;
  explicitFlowKind?: FlowKind;
  needsReview?: boolean;
  linkedPayrollId?: string | null;
}

export interface DescriptionMemoryRule {
  id: string;
  matchKey: string;
  descriptionClean: string;
  categorySlug: string;
  flowKind?: FlowKind;
  isAutoLearned: boolean;
}

export interface InvestmentRecord {
  id: string;
  memberRole: MemberRole;
  institutionCode: "NU" | "BB" | "SAN" | "INTER";
  name: string;
  assetClass: "CDI_LIQUID" | "LCI_LCA" | "TESOURO_IPCA" | "FII_ETF" | "PREVIDENCIA";
  grossCents: bigint;
  netCents: bigint;
  indexer: "CDI" | "IPCA" | "PRE" | "VARIABLE";
  rateBps: number;
  cdiEquivalentBps: number;
  adminFeeBps: number;
  isTaxExempt: boolean;
  liquidityDays: number;
  goalId: string | null;
}

export interface GoalRecord {
  id: string;
  name: string;
  targetCents: bigint;
  currentCents: bigint;
  monthlyTargetCents: bigint;
  targetDate: string;
  isEmergencyFund: boolean;
  emergencyMonthsCovered: number;
}

export interface PixRuleRecord {
  id: string;
  counterpartyHmac: string;
  displayAlias: string;
  maskedDoc: string;
  categorySlug: string;
  flowKind: "FIXED_EXPENSE" | "VARIABLE_EXPENSE" | "INTERNAL_TRANSFER";
  hitCount: number;
}

export interface MonthlyHistoryPoint {
  monthId: string;
  shortLabel: string;
  incomeTonyCents: bigint;
  incomeLoliCents: bigint;
  extraCltTonyCents: bigint;
  extraCltLoliCents: bigint;
  fixedTonyCents: bigint;
  fixedLoliCents: bigint;
  variableTonyCents: bigint;
  variableLoliCents: bigint;
  investedTonyCents: bigint;
  investedLoliCents: bigint;
  netWorthTonyCents: bigint;
  netWorthLoliCents: bigint;
  cdiMonthlyBps: number;
  ipcaMonthlyBps: number;
}

export interface DomusDataset {
  referenceDate: string;
  activeCycleId: string;
  macro: {
    cdiAnnualBps: number;
    selicAnnualBps: number;
    ipca12mBps: number;
  };
  familyMemberHmacs: Set<string>;
  categories: CategoryRecord[];
  connections: ConnectionRecord[];
  payrollRules: PayrollMatcher[];
  descriptionMemory: DescriptionMemoryRule[];
  transactions: TransactionRecord[];
  installmentPlans: ActiveInstallmentPlan[];
  cards: CardUtilizationInput[];
  investments: InvestmentRecord[];
  goals: GoalRecord[];
  pixRules: PixRuleRecord[];
  scoreHistory: ScoreReading[];
  monthlyHistory: MonthlyHistoryPoint[];
  irpfPositions: IrpfPositionSnapshot[];
  irpfDeductibles: IrpfDeductiblePayment[];
}

export const FAMILY_HMAC_TONY = "hmac_cpf_tony_9f81c2a4";
export const FAMILY_HMAC_LOLI = "hmac_cpf_loli_3b74e9d1";

export function normalizeRawSignature(rawText: string): string {
  return rawText
    .toUpperCase()
    .replace(/\d{1,2}\/\d{1,2}/g, "")
    .replace(/\b\d+\b/g, "")
    .replace(/[^A-ZÀ-ÿ\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 48);
}

export function createCanonicalDomusDataset(): DomusDataset {
  const categories: CategoryRecord[] = [
    {
      id: "cat-vivienda",
      slug: "vivienda",
      name: "Vivienda y Condominio",
      isFixed: true,
      irpfDeductibleType: "NONE",
      budgetLimitCents: 460000n,
      colorHex: "#34D399",
    },
    {
      id: "cat-super",
      slug: "supermercado",
      name: "Supermercado y Hogar",
      isFixed: false,
      irpfDeductibleType: "NONE",
      budgetLimitCents: 280000n,
      colorHex: "#F3D77D",
    },
    {
      id: "cat-transporte",
      slug: "transporte",
      name: "Alquiler Moto y Movilidad",
      isFixed: true,
      irpfDeductibleType: "NONE",
      budgetLimitCents: 165000n,
      colorHex: "#38BDF8",
    },
    {
      id: "cat-salud",
      slug: "salud",
      name: "Salud y Farmacia",
      isFixed: true,
      irpfDeductibleType: "HEALTH",
      budgetLimitCents: 135000n,
      colorHex: "#C084FC",
    },
    {
      id: "cat-educacion",
      slug: "educacion",
      name: "Educación y Formación",
      isFixed: true,
      irpfDeductibleType: "EDUCATION",
      budgetLimitCents: 85000n,
      colorHex: "#60A5FA",
    },
    {
      id: "cat-ocio",
      slug: "ocio",
      name: "Restaurantes y Ocio",
      isFixed: false,
      irpfDeductibleType: "NONE",
      budgetLimitCents: 140000n,
      colorHex: "#FB923C",
    },
    {
      id: "cat-servicios",
      slug: "servicios",
      name: "Servicios, Fibra y Energía",
      isFixed: true,
      irpfDeductibleType: "NONE",
      budgetLimitCents: 95000n,
      colorHex: "#F472B6",
    },
  ];

  // Cuentas Bancarias Activas e Históricas por Institución (Open Finance Brasil)
  const connections: ConnectionRecord[] = [
    {
      id: "conn-tony-nu",
      accountProductId: "acc-tony-nu",
      accountName: "Conta Nubank",
      accountSubtype: "PAYMENT",
      memberRole: "tony",
      institutionCode: "NU",
      institutionName: "Nu Pagamentos S.A. (Nubank)",
      shortName: "Nubank",
      cnpj: "18.236.120/0001-58",
      brandDotHex: "#A855F7",
      priorityRank: 1,
      syncLivePluggy: true,
      checkingBalanceCents: 482050n,
      lastSyncedIso: "2026-12-18T06:30:12-03:00",
    },
    {
      id: "conn-loli-nu",
      accountProductId: "acc-loli-nu",
      accountName: "Conta Nubank",
      accountSubtype: "PAYMENT",
      memberRole: "loli",
      institutionCode: "NU",
      institutionName: "Nu Pagamentos S.A. (Nubank)",
      shortName: "Nubank",
      cnpj: "18.236.120/0001-58",
      brandDotHex: "#A855F7",
      priorityRank: 1,
      syncLivePluggy: true,
      checkingBalanceCents: 318025n,
      lastSyncedIso: "2026-12-18T06:30:29-03:00",
    },
    {
      id: "conn-tony-bb",
      accountProductId: "acc-tony-bb",
      accountName: "Conta Corrente BB",
      accountSubtype: "CHECKING",
      memberRole: "tony",
      institutionCode: "BB",
      institutionName: "Banco do Brasil S.A.",
      shortName: "Banco do Brasil",
      cnpj: "00.000.000/0001-91",
      brandDotHex: "#FACC15",
      priorityRank: 2,
      syncLivePluggy: true,
      checkingBalanceCents: 394000n,
      lastSyncedIso: "2026-12-18T06:30:18-03:00",
    },
    {
      id: "conn-loli-bb",
      accountProductId: "acc-loli-bb",
      accountName: "Conta Corrente BB",
      accountSubtype: "CHECKING",
      memberRole: "loli",
      institutionCode: "BB",
      institutionName: "Banco do Brasil S.A.",
      shortName: "Banco do Brasil",
      cnpj: "00.000.000/0001-91",
      brandDotHex: "#FACC15",
      priorityRank: 2,
      syncLivePluggy: true,
      checkingBalanceCents: 242500n,
      lastSyncedIso: "2026-12-18T06:30:34-03:00",
    },
    {
      id: "conn-tony-san",
      accountProductId: "acc-tony-san",
      accountName: "Conta Santander",
      accountSubtype: "CHECKING",
      memberRole: "tony",
      institutionCode: "SAN",
      institutionName: "Banco Santander (Brasil) S.A.",
      shortName: "Santander",
      cnpj: "90.400.888/0001-42",
      brandDotHex: "#EF4444",
      priorityRank: 3,
      syncLivePluggy: true,
      checkingBalanceCents: 215400n,
      lastSyncedIso: "2026-12-18T06:30:24-03:00",
    },
    {
      id: "conn-loli-inter",
      accountProductId: "acc-loli-inter",
      accountName: "Conta Digital Inter",
      accountSubtype: "CHECKING",
      memberRole: "loli",
      institutionCode: "INTER",
      institutionName: "Banco Inter S.A.",
      shortName: "Banco Inter",
      cnpj: "00.416.968/0001-01",
      brandDotHex: "#FB923C",
      priorityRank: 5,
      syncLivePluggy: false,
      checkingBalanceCents: 54000n,
      lastSyncedIso: "2026-12-18T06:30:40-03:00",
    },
    {
      id: "conn-tony-stone",
      accountProductId: "acc-tony-stone",
      accountName: "Conta TON / Stone",
      accountSubtype: "PAYMENT",
      memberRole: "tony",
      institutionCode: "STONE",
      institutionName: "Stone Instituição de Pagamento S.A. (TON)",
      shortName: "Stone / TON",
      cnpj: "16.501.555/0001-57",
      brandDotHex: "#22C55E",
      priorityRank: 7,
      syncLivePluggy: false,
      checkingBalanceCents: 68000n,
      lastSyncedIso: "2026-12-18T06:30:44-03:00",
    },
    {
      id: "conn-tony-caixa",
      accountProductId: "acc-tony-caixa",
      accountName: "Poupança Caixa",
      accountSubtype: "SAVINGS",
      memberRole: "tony",
      institutionCode: "CAIXA",
      institutionName: "Caixa Econômica Federal",
      shortName: "Caixa",
      cnpj: "00.360.305/0001-04",
      brandDotHex: "#38BDF8",
      priorityRank: 4,
      syncLivePluggy: false,
      checkingBalanceCents: 0n,
      lastSyncedIso: "2026-07-14T19:10:00-03:00",
    },
    {
      id: "conn-tony-bemol",
      accountProductId: "acc-tony-bemol",
      accountName: "Conta Bemol Digital",
      accountSubtype: "PAYMENT",
      memberRole: "tony",
      institutionCode: "BEMOL",
      institutionName: "Conta Bemol (Bemol Digital)",
      shortName: "Conta Bemol",
      cnpj: "04.064.747/0001-09",
      brandDotHex: "#3B82F6",
      priorityRank: 6,
      syncLivePluggy: false,
      checkingBalanceCents: 0n,
      lastSyncedIso: "2026-06-22T18:40:00-03:00",
    },
  ];

  const payrollRules: PayrollMatcher[] = [
    {
      id: "pay-tony-bb",
      memberRole: "tony",
      institutionCode: "BB",
      label: "Sueldo BB Tony",
      pattern: "CREDITO SALARIO BB",
      expectedCents: 840000n,
      incomeMode: "VARIABLE",
      isActive: true,
      effectiveFromCycle: "2026-07",
    },
    {
      id: "pay-tony-san",
      memberRole: "tony",
      institutionCode: "SAN",
      label: "Ingreso Santander Tony",
      pattern: "FOLHA PAGAMENTO SANTANDER",
      expectedCents: 435000n,
      incomeMode: "VARIABLE",
      isActive: true,
      effectiveFromCycle: "2026-07",
    },
    {
      id: "pay-loli-bb",
      memberRole: "loli",
      institutionCode: "BB",
      label: "Sueldo BB Loli",
      pattern: "CREDITO SALARIO LOLI",
      expectedCents: 575000n,
      incomeMode: "VARIABLE",
      isActive: true,
      effectiveFromCycle: "2026-07",
    },
  ];

  const descriptionMemory: DescriptionMemoryRule[] = [
    {
      id: "dm-01",
      matchKey: "PIX ENVIADO IMOBILIARIA RESIDENCIAL",
      descriptionClean: "Aluguel de la casa",
      categorySlug: "vivienda",
      flowKind: "FIXED_EXPENSE",
      isAutoLearned: false,
    },
    {
      id: "dm-02",
      matchKey: "PIX LOCACAO MOTO MANAUS",
      descriptionClean: "Alquiler de moto",
      categorySlug: "transporte",
      flowKind: "FIXED_EXPENSE",
      isAutoLearned: false,
    },
    {
      id: "dm-03",
      matchKey: "PIX ENVIADO CONDOMINIO TORRE SUL",
      descriptionClean: "Taxa de Condomínio",
      categorySlug: "vivienda",
      flowKind: "FIXED_EXPENSE",
      isAutoLearned: true,
    },
    {
      id: "dm-04",
      matchKey: "SUPERMERCADO NOVA ERA",
      descriptionClean: "Supermercado Nova Era",
      categorySlug: "supermercado",
      flowKind: "VARIABLE_EXPENSE",
      isAutoLearned: true,
    },
    {
      id: "dm-05",
      matchKey: "ASSAI ATACADISTA COMPRAS MES",
      descriptionClean: "Assaí Atacadista",
      categorySlug: "supermercado",
      flowKind: "VARIABLE_EXPENSE",
      isAutoLearned: true,
    },
  ];

  const transactions: TransactionRecord[] = [
    {
      id: "tx-2612-01",
      cycleId: "2026-12",
      txDate: "2026-12-05",
      memberRole: "tony",
      institutionCode: "BB",
      productId: "acc-tony-bb",
      descriptionRaw: "CREDITO SALARIO BB FOLHA MENSAL",
      descriptionClean: "Sueldo BB Tony",
      categorySlug: "servicios",
      amountCents: 840000n,
      isCreditCardTx: false,
      linkedPayrollId: "pay-tony-bb",
    },
    {
      id: "tx-2612-02",
      cycleId: "2026-12",
      txDate: "2026-12-05",
      memberRole: "tony",
      institutionCode: "SAN",
      productId: "acc-tony-san",
      descriptionRaw: "FOLHA PAGAMENTO SANTANDER CREDITO",
      descriptionClean: "Ingreso Santander Tony",
      categorySlug: "servicios",
      amountCents: 435000n,
      isCreditCardTx: false,
      linkedPayrollId: "pay-tony-san",
    },
    {
      id: "tx-2612-03",
      cycleId: "2026-12",
      txDate: "2026-12-05",
      memberRole: "loli",
      institutionCode: "BB",
      productId: "acc-loli-bb",
      descriptionRaw: "CREDITO SALARIO LOLI FOLHA CLT",
      descriptionClean: "Sueldo BB Loli",
      categorySlug: "servicios",
      amountCents: 575000n,
      isCreditCardTx: false,
      linkedPayrollId: "pay-loli-bb",
    },
    {
      id: "tx-2612-04",
      cycleId: "2026-12",
      txDate: "2026-12-15",
      memberRole: "tony",
      institutionCode: "BB",
      productId: "acc-tony-bb",
      descriptionRaw: "CREDITO 13 SALARIO 2A PARCELA CLT",
      descriptionClean: "13º Salário CLT Tony",
      categorySlug: "servicios",
      amountCents: 390000n,
      isCreditCardTx: false,
    },
    {
      id: "tx-2612-05",
      cycleId: "2026-12",
      txDate: "2026-12-15",
      memberRole: "loli",
      institutionCode: "BB",
      productId: "acc-loli-bb",
      descriptionRaw: "CREDITO DECIMO TERCEIRO SALARIO CLT",
      descriptionClean: "13º Salário CLT Loli",
      categorySlug: "servicios",
      amountCents: 230000n,
      isCreditCardTx: false,
    },
    {
      id: "tx-2612-06",
      cycleId: "2026-12",
      txDate: "2026-12-06",
      memberRole: "tony",
      institutionCode: "NU",
      productId: "acc-tony-nu",
      descriptionRaw: "PIX ENVIADO IMOBILIARIA RESIDENCIAL",
      descriptionClean: "Aluguel de la casa",
      categorySlug: "vivienda",
      amountCents: -265000n,
      isCreditCardTx: false,
      counterpartyHmac: "hmac_imobiliaria_alquiler_01",
      counterpartyMasked: "14.280.***/0001-**",
    },
    {
      id: "tx-2612-06m",
      cycleId: "2026-12",
      txDate: "2026-12-06",
      memberRole: "tony",
      institutionCode: "NU",
      productId: "acc-tony-nu",
      descriptionRaw: "PIX LOCACAO MOTO MANAUS",
      descriptionClean: "Alquiler de moto",
      categorySlug: "transporte",
      amountCents: -80000n,
      isCreditCardTx: false,
      counterpartyHmac: "hmac_alquiler_moto_03",
      counterpartyMasked: "31.409.***/0001-**",
    },
    {
      id: "tx-2612-07",
      cycleId: "2026-12",
      txDate: "2026-12-07",
      memberRole: "loli",
      institutionCode: "NU",
      productId: "acc-loli-nu",
      descriptionRaw: "PIX ENVIADO CONDOMINIO TORRE SUL",
      descriptionClean: "Taxa de Condomínio",
      categorySlug: "vivienda",
      amountCents: -92000n,
      isCreditCardTx: false,
      counterpartyHmac: "hmac_condominio_residencial_02",
      counterpartyMasked: "22.910.***/0001-**",
    },
    {
      id: "tx-2612-08",
      cycleId: "2026-12",
      txDate: "2026-12-08",
      memberRole: "tony",
      institutionCode: "BB",
      productId: "acc-tony-bb",
      descriptionRaw: "DEB AUT UNIMED PLANO SAUDE FAMILIAR",
      descriptionClean: "Plano de Saúde Unimed",
      categorySlug: "salud",
      amountCents: -112000n,
      isCreditCardTx: false,
      counterpartyMasked: "04.512.***/0001-**",
    },
    {
      id: "tx-2612-09",
      cycleId: "2026-12",
      txDate: "2026-12-09",
      memberRole: "loli",
      institutionCode: "BB",
      productId: "acc-loli-bb",
      descriptionRaw: "PIX INSTITUTO POS GRADUACAO BRASIL",
      descriptionClean: "Pós-Graduação Loli",
      categorySlug: "educacion",
      amountCents: -78000n,
      isCreditCardTx: false,
      counterpartyMasked: "11.840.***/0001-**",
    },
    {
      id: "tx-2612-10",
      cycleId: "2026-12",
      txDate: "2026-12-10",
      memberRole: "tony",
      institutionCode: "SAN",
      productId: "acc-tony-san",
      descriptionRaw: "VIVO FIBRA + ENERGIA AMAZONAS",
      descriptionClean: "Energía Eléctrica y Fibra",
      categorySlug: "servicios",
      amountCents: -76500n,
      isCreditCardTx: false,
    },
    {
      id: "tx-2612-11a",
      cycleId: "2026-12",
      txDate: "2026-12-08",
      memberRole: "tony",
      institutionCode: "NU",
      productId: "acc-tony-nu",
      descriptionRaw: "PIX ENVIADO LOLI AJUSTE CASA",
      descriptionClean: "PIX Interno a Loli",
      categorySlug: "servicios",
      amountCents: -150000n,
      isCreditCardTx: false,
      counterpartyHmac: FAMILY_HMAC_LOLI,
      counterpartyMasked: "***.482.910-**",
    },
    {
      id: "tx-2612-11b",
      cycleId: "2026-12",
      txDate: "2026-12-08",
      memberRole: "loli",
      institutionCode: "NU",
      productId: "acc-loli-nu",
      descriptionRaw: "PIX RECEBIDO TONY AJUSTE CASA",
      descriptionClean: "PIX Interno de Tony",
      categorySlug: "servicios",
      amountCents: 150000n,
      isCreditCardTx: false,
      counterpartyHmac: FAMILY_HMAC_TONY,
      counterpartyMasked: "***.731.204-**",
    },
    {
      id: "tx-2612-12",
      cycleId: "2026-12",
      txDate: "2026-12-11",
      memberRole: "tony",
      institutionCode: "BB",
      productId: "acc-tony-bb",
      descriptionRaw: "PAGAMENTO DE FATURA CARTAO NUBANK",
      descriptionClean: "Pago Factura Nubank (Neutro)",
      categorySlug: "servicios",
      amountCents: -284000n,
      isCreditCardTx: false,
    },
    {
      id: "tx-2612-13",
      cycleId: "2026-12",
      txDate: "2026-12-06",
      memberRole: "tony",
      institutionCode: "NU",
      productId: "acc-tony-nu",
      descriptionRaw: "APLICACAO RDB CAIXINHA RESERVA",
      descriptionClean: "Aporte Caixinha Reserva Tony",
      categorySlug: "servicios",
      amountCents: -290000n,
      isCreditCardTx: false,
    },
    {
      id: "tx-2612-14",
      cycleId: "2026-12",
      txDate: "2026-12-07",
      memberRole: "loli",
      institutionCode: "BB",
      productId: "acc-loli-bb",
      descriptionRaw: "APLICACAO LCI BANCO DO BRASIL 94 CDI",
      descriptionClean: "Aporte LCI Exenta Loli",
      categorySlug: "servicios",
      amountCents: -160000n,
      isCreditCardTx: false,
    },
    {
      id: "tx-2612-15",
      cycleId: "2026-12",
      txDate: "2026-12-09",
      memberRole: "loli",
      institutionCode: "NU",
      productId: "card-loli-nu",
      descriptionRaw: "SUPERMERCADO NOVA ERA",
      descriptionClean: "Supermercado Nova Era",
      categorySlug: "supermercado",
      amountCents: -94500n,
      isCreditCardTx: true,
    },
    {
      id: "tx-2612-16",
      cycleId: "2026-12",
      txDate: "2026-12-12",
      memberRole: "tony",
      institutionCode: "NU",
      productId: "card-tony-nu",
      descriptionRaw: "ASSAI ATACADISTA COMPRAS MES",
      descriptionClean: "Assaí Atacadista",
      categorySlug: "supermercado",
      amountCents: -88200n,
      isCreditCardTx: true,
    },
    {
      id: "tx-2612-17",
      cycleId: "2026-12",
      txDate: "2026-12-13",
      memberRole: "tony",
      institutionCode: "NU",
      productId: "card-tony-nu",
      descriptionRaw: "AMAZON BR EQUIPAMENTO HOME OFFICE 4/10",
      descriptionClean: "Equipamiento Home Office",
      categorySlug: "servicios",
      amountCents: -42000n,
      isCreditCardTx: true,
      installmentNum: 4,
      installmentTotal: 10,
    },
    {
      id: "tx-2612-18",
      cycleId: "2026-12",
      txDate: "2026-12-14",
      memberRole: "tony",
      institutionCode: "SAN",
      productId: "card-tony-san",
      descriptionRaw: "BEMOL ELETRO AR CONDICIONADO INVERTER 5/6",
      descriptionClean: "Climatización Inverter",
      categorySlug: "vivienda",
      amountCents: -48000n,
      isCreditCardTx: true,
      installmentNum: 5,
      installmentTotal: 6,
    },
    {
      id: "tx-2612-19",
      cycleId: "2026-12",
      txDate: "2026-12-15",
      memberRole: "loli",
      institutionCode: "NU",
      productId: "card-loli-nu",
      descriptionRaw: "LATAM AIRLINES PASSAGENS 2/5",
      descriptionClean: "Pasajes LATAM",
      categorySlug: "ocio",
      amountCents: -54000n,
      isCreditCardTx: true,
      installmentNum: 2,
      installmentTotal: 5,
    },
    {
      id: "tx-2612-20",
      cycleId: "2026-12",
      txDate: "2026-12-16",
      memberRole: "tony",
      institutionCode: "BB",
      productId: "card-tony-bb",
      descriptionRaw: "POSTO SHELL COMBUSTIVEL + UBER",
      descriptionClean: "Combustible Moto y Movilidad",
      categorySlug: "transporte",
      amountCents: -52400n,
      isCreditCardTx: true,
    },
    {
      id: "tx-2612-21",
      cycleId: "2026-12",
      txDate: "2026-12-17",
      memberRole: "loli",
      institutionCode: "BB",
      productId: "card-loli-bb",
      descriptionRaw: "DROGASIL FARMACIA",
      descriptionClean: "Farmacia Drogasil",
      categorySlug: "salud",
      amountCents: -16800n,
      isCreditCardTx: true,
    },
    {
      id: "tx-2612-22",
      cycleId: "2026-12",
      txDate: "2026-12-17",
      memberRole: "tony",
      institutionCode: "NU",
      productId: "acc-tony-nu",
      descriptionRaw: "PIX ENVIADO CARLOS M REPAROS LTDA",
      descriptionClean: "Carlos M. Reparos",
      categorySlug: "servicios",
      amountCents: -24000n,
      isCreditCardTx: false,
      counterpartyHmac: "hmac_tercero_carlos_reparos_99",
      counterpartyMasked: "***.619.402-**",
      needsReview: true,
    },
    {
      id: "tx-2612-23",
      cycleId: "2026-12",
      txDate: "2026-12-18",
      memberRole: "loli",
      institutionCode: "NU",
      productId: "card-loli-nu",
      descriptionRaw: "COCO BAMBU JANTAR ANIVERSARIO",
      descriptionClean: "Restaurante Coco Bambu",
      categorySlug: "ocio",
      amountCents: -38500n,
      isCreditCardTx: true,
    },
    {
      id: "tx-hist-caixa-01",
      cycleId: "2026-03",
      txDate: "2026-03-06",
      memberRole: "tony",
      institutionCode: "CAIXA",
      productId: "acc-tony-caixa",
      descriptionRaw: "CREDITO SALARIO CAIXA INICIO BRASIL",
      descriptionClean: "Ingreso Caixa Tony",
      categorySlug: "servicios",
      amountCents: 1120000n,
      isCreditCardTx: false,
    },
    {
      id: "tx-hist-bemol-01",
      cycleId: "2026-04",
      txDate: "2026-04-14",
      memberRole: "tony",
      institutionCode: "BEMOL",
      productId: "acc-tony-bemol",
      descriptionRaw: "CONTA BEMOL COMPRA MOBILIARIO CASA",
      descriptionClean: "Mobiliario Casa Bemol",
      categorySlug: "vivienda",
      amountCents: -189000n,
      isCreditCardTx: false,
    },
    {
      id: "tx-hist-inter-01",
      cycleId: "2026-05",
      txDate: "2026-05-19",
      memberRole: "loli",
      institutionCode: "INTER",
      productId: "acc-loli-inter",
      descriptionRaw: "SUPERMERCADO DB COMPRA INTER DEBITO",
      descriptionClean: "Supermercado DB",
      categorySlug: "supermercado",
      amountCents: -76400n,
      isCreditCardTx: false,
    },
    {
      id: "tx-hist-stone-01",
      cycleId: "2026-06",
      txDate: "2026-06-11",
      memberRole: "tony",
      institutionCode: "STONE",
      productId: "acc-tony-stone",
      descriptionRaw: "RECEBIMENTO CONTA TON STONE SERVICOS",
      descriptionClean: "Cobros Cuenta TON / Stone",
      categorySlug: "servicios",
      amountCents: 215000n,
      isCreditCardTx: false,
    },
  ];

  const installmentPlans: ActiveInstallmentPlan[] = [
    {
      id: "inst-01",
      description: "Climatización Inverter Bemol",
      institutionCode: "SAN",
      memberRole: "tony",
      currentInstallment: 5,
      totalInstallments: 6, // Resta 1 cuota futura = R$ 480
      monthlyInstallmentCents: 48000n,
    },
    {
      id: "inst-02",
      description: "Pasajes LATAM Familiar",
      institutionCode: "NU",
      memberRole: "loli",
      currentInstallment: 2,
      totalInstallments: 5, // Restan 3 cuotas futuras = R$ 1.620
      monthlyInstallmentCents: 54000n,
    },
    {
      id: "inst-03",
      description: "Equipamiento Home Office Amazon",
      institutionCode: "NU",
      memberRole: "tony",
      currentInstallment: 4,
      totalInstallments: 10, // Restan 6 cuotas futuras = R$ 2.520
      monthlyInstallmentCents: 42000n,
    },
    {
      id: "inst-04",
      description: "Seguro Anual Residencial y Moto",
      institutionCode: "BB",
      memberRole: "tony",
      currentInstallment: 6,
      totalInstallments: 8, // Restan 2 cuotas futuras = R$ 620
      monthlyInstallmentCents: 31000n,
    },
  ];

  // Tarjetas y estado crediticio por cada banco vinculado (incluyendo estado en gris "Sin crédito")
  const cards: CardUtilizationInput[] = [
    {
      productId: "card-tony-nu",
      institutionCode: "NU",
      institutionShortName: "Nubank",
      brandDotHex: "#A855F7",
      cardName: "Nubank Ultravioleta",
      memberRole: "tony",
      hasCreditLine: true,
      currentBillCents: 218000n,
      futureInstallmentsCents: 252000n,
      usedLimitCents: 470000n,
      totalLimitCents: 1800000n,
      paidInFull: true,
      hasRotativoCharges: false,
    },
    {
      productId: "card-loli-nu",
      institutionCode: "NU",
      institutionShortName: "Nubank",
      brandDotHex: "#A855F7",
      cardName: "Nubank Platinum",
      memberRole: "loli",
      hasCreditLine: true,
      currentBillCents: 150000n,
      futureInstallmentsCents: 162000n,
      usedLimitCents: 312000n,
      totalLimitCents: 1100000n,
      paidInFull: true,
      hasRotativoCharges: false,
    },
    {
      productId: "card-tony-bb",
      institutionCode: "BB",
      institutionShortName: "Banco do Brasil",
      brandDotHex: "#FACC15",
      cardName: "Ourocard Visa Infinite",
      memberRole: "tony",
      hasCreditLine: true,
      currentBillCents: 130000n,
      futureInstallmentsCents: 62000n,
      usedLimitCents: 192000n,
      totalLimitCents: 1400000n,
      paidInFull: true,
      hasRotativoCharges: false,
    },
    {
      productId: "card-loli-bb",
      institutionCode: "BB",
      institutionShortName: "Banco do Brasil",
      brandDotHex: "#FACC15",
      cardName: "Ourocard Platinum",
      memberRole: "loli",
      hasCreditLine: true,
      currentBillCents: 96000n,
      futureInstallmentsCents: 0n,
      usedLimitCents: 96000n,
      totalLimitCents: 800000n,
      paidInFull: true,
      hasRotativoCharges: false,
    },
    {
      productId: "card-tony-san",
      institutionCode: "SAN",
      institutionShortName: "Santander",
      brandDotHex: "#EF4444",
      cardName: "Santander Unique",
      memberRole: "tony",
      hasCreditLine: true,
      currentBillCents: 120000n,
      futureInstallmentsCents: 48000n,
      usedLimitCents: 168000n,
      totalLimitCents: 900000n,
      paidInFull: true,
      hasRotativoCharges: false,
    },
    // Bancos vinculados SIN línea de crédito aprobada/activa -> Estado vacío obligatorio en GRIS "Sin crédito"
    {
      productId: "nocredit-loli-inter",
      institutionCode: "INTER",
      institutionShortName: "Banco Inter",
      brandDotHex: "#FB923C",
      cardName: "Sin tarjeta de crédito",
      memberRole: "loli",
      hasCreditLine: false,
      currentBillCents: 0n,
      futureInstallmentsCents: 0n,
      usedLimitCents: 0n,
      totalLimitCents: 0n,
      paidInFull: true,
      hasRotativoCharges: false,
    },
    {
      productId: "nocredit-tony-stone",
      institutionCode: "STONE",
      institutionShortName: "Stone / TON",
      brandDotHex: "#22C55E",
      cardName: "Cuenta de Pagos (Sin crédito)",
      memberRole: "tony",
      hasCreditLine: false,
      currentBillCents: 0n,
      futureInstallmentsCents: 0n,
      usedLimitCents: 0n,
      totalLimitCents: 0n,
      paidInFull: true,
      hasRotativoCharges: false,
    },
    {
      productId: "nocredit-tony-bemol",
      institutionCode: "BEMOL",
      institutionShortName: "Conta Bemol",
      brandDotHex: "#3B82F6",
      cardName: "Cuenta Digital (Sin crédito)",
      memberRole: "tony",
      hasCreditLine: false,
      currentBillCents: 0n,
      futureInstallmentsCents: 0n,
      usedLimitCents: 0n,
      totalLimitCents: 0n,
      paidInFull: true,
      hasRotativoCharges: false,
    },
    {
      productId: "nocredit-tony-caixa",
      institutionCode: "CAIXA",
      institutionShortName: "Caixa",
      brandDotHex: "#38BDF8",
      cardName: "Poupança / Débito (Sin crédito)",
      memberRole: "tony",
      hasCreditLine: false,
      currentBillCents: 0n,
      futureInstallmentsCents: 0n,
      usedLimitCents: 0n,
      totalLimitCents: 0n,
      paidInFull: true,
      hasRotativoCharges: false,
    },
  ];

  const goals: GoalRecord[] = [
    {
      id: "goal-emergency",
      name: "Reserva de Liquidez (6 Meses)",
      targetCents: 5400000n,
      currentCents: 5400000n,
      monthlyTargetCents: 0n,
      targetDate: "2026-11-30",
      isEmergencyFund: true,
      emergencyMonthsCovered: 6,
    },
    {
      id: "goal-property",
      name: "Entrada Inmueble Propio Brasil",
      targetCents: 16000000n,
      currentCents: 7854000n,
      monthlyTargetCents: 350000n,
      targetDate: "2028-08-31",
      isEmergencyFund: false,
      emergencyMonthsCovered: 0,
    },
    {
      id: "goal-travel",
      name: "Fondo Viajes Tony y Loli",
      targetCents: 2400000n,
      currentCents: 1728025n,
      monthlyTargetCents: 100000n,
      targetDate: "2027-07-01",
      isEmergencyFund: false,
      emergencyMonthsCovered: 0,
    },
  ];

  const investments: InvestmentRecord[] = [
    {
      id: "inv-01",
      memberRole: "tony",
      institutionCode: "NU",
      name: "Caixinha Reserva Inmediata RDB",
      assetClass: "CDI_LIQUID",
      grossCents: 3890000n,
      netCents: 3800000n,
      indexer: "CDI",
      rateBps: 10000,
      cdiEquivalentBps: 10000,
      adminFeeBps: 0,
      isTaxExempt: false,
      liquidityDays: 0,
      goalId: "goal-emergency",
    },
    {
      id: "inv-02",
      memberRole: "loli",
      institutionCode: "NU",
      name: "Caixinha Liquidez Diaria Loli",
      assetClass: "CDI_LIQUID",
      grossCents: 1645000n,
      netCents: 1600000n,
      indexer: "CDI",
      rateBps: 10000,
      cdiEquivalentBps: 10000,
      adminFeeBps: 0,
      isTaxExempt: false,
      liquidityDays: 0,
      goalId: "goal-emergency",
    },
    {
      id: "inv-03",
      memberRole: "loli",
      institutionCode: "BB",
      name: "LCI Banco do Brasil 94% CDI (Exenta IR)",
      assetClass: "LCI_LCA",
      grossCents: 3120000n,
      netCents: 3120000n,
      indexer: "CDI",
      rateBps: 9400,
      cdiEquivalentBps: 11394,
      adminFeeBps: 0,
      isTaxExempt: true,
      liquidityDays: 90,
      goalId: "goal-property",
    },
    {
      id: "inv-04",
      memberRole: "tony",
      institutionCode: "BB",
      name: "Tesouro IPCA+ 2029",
      assetClass: "TESOURO_IPCA",
      grossCents: 2940000n,
      netCents: 2854000n,
      indexer: "IPCA",
      rateBps: 645,
      cdiEquivalentBps: 10680,
      adminFeeBps: 20,
      isTaxExempt: false,
      liquidityDays: 1,
      goalId: "goal-property",
    },
    {
      id: "inv-05",
      memberRole: "tony",
      institutionCode: "SAN",
      name: "CDB Santander Automático 84% CDI",
      assetClass: "CDI_LIQUID",
      grossCents: 910000n,
      netCents: 880000n,
      indexer: "CDI",
      rateBps: 8400,
      cdiEquivalentBps: 8400,
      adminFeeBps: 0,
      isTaxExempt: false,
      liquidityDays: 0,
      goalId: "goal-travel",
    },
    {
      id: "inv-06",
      memberRole: "tony",
      institutionCode: "NU",
      name: "FIIs Logística & ETF IVVB11",
      assetClass: "FII_ETF",
      grossCents: 1728025n,
      netCents: 1728025n,
      indexer: "VARIABLE",
      rateBps: 1290,
      cdiEquivalentBps: 11070,
      adminFeeBps: 15,
      isTaxExempt: true,
      liquidityDays: 2,
      goalId: "goal-property",
    },
  ];

  const pixRules: PixRuleRecord[] = [
    {
      id: "pix-01",
      counterpartyHmac: "hmac_imobiliaria_alquiler_01",
      displayAlias: "Aluguel de la casa",
      maskedDoc: "14.280.***/0001-**",
      categorySlug: "vivienda",
      flowKind: "FIXED_EXPENSE",
      hitCount: 11,
    },
    {
      id: "pix-01m",
      counterpartyHmac: "hmac_alquiler_moto_03",
      displayAlias: "Alquiler de moto",
      maskedDoc: "31.409.***/0001-**",
      categorySlug: "transporte",
      flowKind: "FIXED_EXPENSE",
      hitCount: 9,
    },
    {
      id: "pix-02",
      counterpartyHmac: "hmac_condominio_residencial_02",
      displayAlias: "Taxa de Condomínio",
      maskedDoc: "22.910.***/0001-**",
      categorySlug: "vivienda",
      flowKind: "FIXED_EXPENSE",
      hitCount: 11,
    },
    {
      id: "pix-03",
      counterpartyHmac: FAMILY_HMAC_LOLI,
      displayAlias: "Transferencia Interna Loli (Neutra)",
      maskedDoc: "***.482.910-**",
      categorySlug: "servicios",
      flowKind: "INTERNAL_TRANSFER",
      hitCount: 24,
    },
    {
      id: "pix-04",
      counterpartyHmac: FAMILY_HMAC_TONY,
      displayAlias: "Transferencia Interna Tony (Neutra)",
      maskedDoc: "***.731.204-**",
      categorySlug: "servicios",
      flowKind: "INTERNAL_TRANSFER",
      hitCount: 19,
    },
  ];

  const scoreHistory: ScoreReading[] = [
    { cycleId: "2026-07", memberRole: "tony", serasa: 742, spc: 718, positivo: 755 },
    { cycleId: "2026-08", memberRole: "tony", serasa: 768, spc: 744, positivo: 780 },
    { cycleId: "2026-09", memberRole: "tony", serasa: 794, spc: 771, positivo: 808 },
    { cycleId: "2026-10", memberRole: "tony", serasa: 822, spc: 796, positivo: 834 },
    { cycleId: "2026-11", memberRole: "tony", serasa: 846, spc: 821, positivo: 858 },
    { cycleId: "2026-12", memberRole: "tony", serasa: 874, spc: 848, positivo: 882 },

    { cycleId: "2026-07", memberRole: "loli", serasa: 728, spc: 705, positivo: 740 },
    { cycleId: "2026-08", memberRole: "loli", serasa: 752, spc: 731, positivo: 766 },
    { cycleId: "2026-09", memberRole: "loli", serasa: 781, spc: 759, positivo: 792 },
    { cycleId: "2026-10", memberRole: "loli", serasa: 806, spc: 784, positivo: 819 },
    { cycleId: "2026-11", memberRole: "loli", serasa: 832, spc: 810, positivo: 844 },
    { cycleId: "2026-12", memberRole: "loli", serasa: 856, spc: 835, positivo: 868 },
  ];

  const monthlyHistory: MonthlyHistoryPoint[] = [
    {
      monthId: "2026-02",
      shortLabel: "Feb",
      incomeTonyCents: 1120000n,
      incomeLoliCents: 490000n,
      extraCltTonyCents: 0n,
      extraCltLoliCents: 0n,
      fixedTonyCents: 380000n,
      fixedLoliCents: 160000n,
      variableTonyCents: 390000n,
      variableLoliCents: 210000n,
      investedTonyCents: 250000n,
      investedLoliCents: 100000n,
      netWorthTonyCents: 4850000n,
      netWorthLoliCents: 2450000n,
      cdiMonthlyBps: 89,
      ipcaMonthlyBps: 44,
    },
    {
      monthId: "2026-03",
      shortLabel: "Mar",
      incomeTonyCents: 1120000n,
      incomeLoliCents: 490000n,
      extraCltTonyCents: 0n,
      extraCltLoliCents: 0n,
      fixedTonyCents: 395000n,
      fixedLoliCents: 165000n,
      variableTonyCents: 340000n,
      variableLoliCents: 195000n,
      investedTonyCents: 280000n,
      investedLoliCents: 120000n,
      netWorthTonyCents: 5320000n,
      netWorthLoliCents: 2710000n,
      cdiMonthlyBps: 91,
      ipcaMonthlyBps: 38,
    },
    {
      monthId: "2026-04",
      shortLabel: "Abr",
      incomeTonyCents: 1180000n,
      incomeLoliCents: 520000n,
      extraCltTonyCents: 0n,
      extraCltLoliCents: 0n,
      fixedTonyCents: 410000n,
      fixedLoliCents: 170000n,
      variableTonyCents: 355000n,
      variableLoliCents: 185000n,
      investedTonyCents: 300000n,
      investedLoliCents: 135000n,
      netWorthTonyCents: 5890000n,
      netWorthLoliCents: 3040000n,
      cdiMonthlyBps: 92,
      ipcaMonthlyBps: 36,
    },
    {
      monthId: "2026-05",
      shortLabel: "May",
      incomeTonyCents: 1180000n,
      incomeLoliCents: 520000n,
      extraCltTonyCents: 0n,
      extraCltLoliCents: 0n,
      fixedTonyCents: 415000n,
      fixedLoliCents: 170000n,
      variableTonyCents: 325000n,
      variableLoliCents: 175000n,
      investedTonyCents: 320000n,
      investedLoliCents: 145000n,
      netWorthTonyCents: 6510000n,
      netWorthLoliCents: 3420000n,
      cdiMonthlyBps: 93,
      ipcaMonthlyBps: 39,
    },
    {
      monthId: "2026-06",
      shortLabel: "Jun",
      incomeTonyCents: 1275000n,
      incomeLoliCents: 550000n,
      extraCltTonyCents: 215000n,
      extraCltLoliCents: 0n,
      fixedTonyCents: 425000n,
      fixedLoliCents: 170000n,
      variableTonyCents: 330000n,
      variableLoliCents: 180000n,
      investedTonyCents: 410000n,
      investedLoliCents: 150000n,
      netWorthTonyCents: 7280000n,
      netWorthLoliCents: 3810000n,
      cdiMonthlyBps: 94,
      ipcaMonthlyBps: 33,
    },
    {
      monthId: "2026-07",
      shortLabel: "Jul",
      incomeTonyCents: 1275000n,
      incomeLoliCents: 575000n,
      extraCltTonyCents: 0n,
      extraCltLoliCents: 0n,
      fixedTonyCents: 430000n,
      fixedLoliCents: 170000n,
      variableTonyCents: 315000n,
      variableLoliCents: 175000n,
      investedTonyCents: 340000n,
      investedLoliCents: 160000n,
      netWorthTonyCents: 7940000n,
      netWorthLoliCents: 4190000n,
      cdiMonthlyBps: 95,
      ipcaMonthlyBps: 35,
    },
    {
      monthId: "2026-08",
      shortLabel: "Ago",
      incomeTonyCents: 1275000n,
      incomeLoliCents: 575000n,
      extraCltTonyCents: 0n,
      extraCltLoliCents: 0n,
      fixedTonyCents: 430000n,
      fixedLoliCents: 170000n,
      variableTonyCents: 310000n,
      variableLoliCents: 168000n,
      investedTonyCents: 350000n,
      investedLoliCents: 165000n,
      netWorthTonyCents: 8610000n,
      netWorthLoliCents: 4580000n,
      cdiMonthlyBps: 95,
      ipcaMonthlyBps: 31,
    },
    {
      monthId: "2026-09",
      shortLabel: "Sep",
      incomeTonyCents: 1275000n,
      incomeLoliCents: 575000n,
      extraCltTonyCents: 0n,
      extraCltLoliCents: 0n,
      fixedTonyCents: 432000n,
      fixedLoliCents: 170000n,
      variableTonyCents: 298000n,
      variableLoliCents: 172000n,
      investedTonyCents: 360000n,
      investedLoliCents: 165000n,
      netWorthTonyCents: 9290000n,
      netWorthLoliCents: 4990000n,
      cdiMonthlyBps: 96,
      ipcaMonthlyBps: 37,
    },
    {
      monthId: "2026-10",
      shortLabel: "Oct",
      incomeTonyCents: 1275000n,
      incomeLoliCents: 575000n,
      extraCltTonyCents: 0n,
      extraCltLoliCents: 0n,
      fixedTonyCents: 433000n,
      fixedLoliCents: 170000n,
      variableTonyCents: 305000n,
      variableLoliCents: 169000n,
      investedTonyCents: 355000n,
      investedLoliCents: 165000n,
      netWorthTonyCents: 9980000n,
      netWorthLoliCents: 5410000n,
      cdiMonthlyBps: 96,
      ipcaMonthlyBps: 40,
    },
    {
      monthId: "2026-11",
      shortLabel: "Nov",
      incomeTonyCents: 1275000n,
      incomeLoliCents: 575000n,
      extraCltTonyCents: 360000n,
      extraCltLoliCents: 210000n,
      fixedTonyCents: 433500n,
      fixedLoliCents: 170000n,
      variableTonyCents: 312000n,
      variableLoliCents: 178000n,
      investedTonyCents: 480000n,
      investedLoliCents: 240000n,
      netWorthTonyCents: 10390000n,
      netWorthLoliCents: 5890000n,
      cdiMonthlyBps: 97,
      ipcaMonthlyBps: 39,
    },
    {
      monthId: "2026-12",
      shortLabel: "Dic",
      incomeTonyCents: 1275000n,
      incomeLoliCents: 575000n,
      extraCltTonyCents: 390000n,
      extraCltLoliCents: 230000n,
      fixedTonyCents: 533500n,
      fixedLoliCents: 170000n,
      variableTonyCents: 254600n,
      variableLoliCents: 203800n,
      investedTonyCents: 290000n,
      investedLoliCents: 160000n,
      netWorthTonyCents: 10421475n,
      netWorthLoliCents: 5334525n, // Suma exacta Ambos: R$ 157.560,00 (R$ 17.739,75 Cuentas + R$ 139.820,25 Ahorros)
      cdiMonthlyBps: 97,
      ipcaMonthlyBps: 41,
    },
  ];

  const irpfPositions: IrpfPositionSnapshot[] = [
    {
      memberRole: "tony",
      institutionCode: "NU",
      itemDescription: "Conta de Pagamento e RDB Caixinhas",
      receitaGroupCode: "04",
      receitaItemCode: "02",
      balancePrevYearEndCents: 0n,
      balanceCurrYearEndCents: 4282050n,
      exemptYieldsYearCents: 0n,
      taxableExclusiveYieldsYearCents: 268400n,
    },
    {
      memberRole: "tony",
      institutionCode: "BB",
      itemDescription: "Conta Corrente e Tesouro IPCA+ 2029",
      receitaGroupCode: "04",
      receitaItemCode: "02",
      balancePrevYearEndCents: 0n,
      balanceCurrYearEndCents: 3248000n,
      exemptYieldsYearCents: 0n,
      taxableExclusiveYieldsYearCents: 194200n,
    },
    {
      memberRole: "tony",
      institutionCode: "SAN",
      itemDescription: "Conta Corrente e CDB Santander",
      receitaGroupCode: "04",
      receitaItemCode: "02",
      balancePrevYearEndCents: 0n,
      balanceCurrYearEndCents: 1095400n,
      exemptYieldsYearCents: 0n,
      taxableExclusiveYieldsYearCents: 61500n,
    },
    {
      memberRole: "tony",
      institutionCode: "NU",
      itemDescription: "Cotas FIIs e ETF IVVB11 Custódia NuInvest",
      receitaGroupCode: "07",
      receitaItemCode: "03",
      balancePrevYearEndCents: 0n,
      balanceCurrYearEndCents: 1728025n,
      exemptYieldsYearCents: 118900n,
      taxableExclusiveYieldsYearCents: 0n,
    },
    {
      memberRole: "tony",
      institutionCode: "CAIXA",
      itemDescription: "Poupança Caixa (Rendimientos 2026)",
      receitaGroupCode: "04",
      receitaItemCode: "01",
      balancePrevYearEndCents: 0n,
      balanceCurrYearEndCents: 0n,
      exemptYieldsYearCents: 18400n,
      taxableExclusiveYieldsYearCents: 0n,
    },
    {
      memberRole: "loli",
      institutionCode: "NU",
      itemDescription: "Conta de Pagamento e RDB Liquidez Diária",
      receitaGroupCode: "04",
      receitaItemCode: "02",
      balancePrevYearEndCents: 0n,
      balanceCurrYearEndCents: 1918025n,
      exemptYieldsYearCents: 0n,
      taxableExclusiveYieldsYearCents: 112600n,
    },
    {
      memberRole: "loli",
      institutionCode: "BB",
      itemDescription: "LCI Banco do Brasil Isenta e Conta Corrente",
      receitaGroupCode: "04",
      receitaItemCode: "03",
      balancePrevYearEndCents: 0n,
      balanceCurrYearEndCents: 3362500n,
      exemptYieldsYearCents: 246800n,
      taxableExclusiveYieldsYearCents: 0n,
    },
  ];

  const irpfDeductibles: IrpfDeductiblePayment[] = [
    {
      memberRole: "tony",
      deductibleType: "HEALTH",
      providerName: "Unimed Cooperativa Médica (Plano Familiar)",
      providerDocMasked: "04.512.***/0001-**",
      amountCents: 1184000n,
    },
    {
      memberRole: "loli",
      deductibleType: "EDUCATION",
      providerName: "Instituto Brasileiro de Pós-Graduação",
      providerDocMasked: "11.840.***/0001-**",
      amountCents: 858000n,
    },
    {
      memberRole: "loli",
      deductibleType: "HEALTH",
      providerName: "Clínica Odontológica Integrada Ltda",
      providerDocMasked: "19.304.***/0001-**",
      amountCents: 245000n,
    },
  ];

  return {
    referenceDate: "2026-12-18",
    activeCycleId: "2026-12",
    macro: {
      cdiAnnualBps: 1165,
      selicAnnualBps: 1175,
      ipca12mBps: 458,
    },
    familyMemberHmacs: new Set([FAMILY_HMAC_TONY, FAMILY_HMAC_LOLI]),
    categories,
    connections,
    payrollRules,
    descriptionMemory,
    transactions,
    installmentPlans,
    cards,
    investments,
    goals,
    pixRules,
    scoreHistory,
    monthlyHistory,
    irpfPositions,
    irpfDeductibles,
  };
}
