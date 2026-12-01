import {
  pgTable,
  uuid,
  text,
  bigint,
  integer,
  boolean,
  date,
  timestamp,
  numeric,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const householdMembers = pgTable("household_members", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  displayName: text("display_name").notNull(),
  role: text("role").$type<"tony" | "loli">().notNull(),
  webauthnCredentialId: text("webauthn_credential_id"),
  webauthnPublicKey: text("webauthn_public_key"),
  webauthnCounter: integer("webauthn_counter").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const pluggyConnections = pgTable(
  "pluggy_connections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    memberId: uuid("member_id")
      .references(() => householdMembers.id, { onDelete: "cascade" })
      .notNull(),
    institutionCode: text("institution_code").notNull(), // NU | BB | SAN | CAIXA | INTER | BEMOL | STONE
    institutionName: text("institution_name").notNull(),
    institutionCnpj: text("institution_cnpj").notNull(),
    priorityRank: integer("priority_rank").notNull(), // 1:Nubank, 2:BB, 3:Santander | Historical: 101:Caixa, 102:Inter, 103:Bemol, 104:Stone
    lifecycleStatus: text("lifecycle_status")
      .$type<"ACTIVE" | "ARCHIVED">()
      .default("ACTIVE")
      .notNull(),
    pluggyItemId: text("pluggy_item_id").unique(),
    clientIdEnc: text("client_id_enc"),
    clientSecretEnc: text("client_secret_enc"),
    ivHex: text("iv_hex"),
    authTagHex: text("auth_tag_hex"),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    consentExpiresAt: timestamp("consent_expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("idx_conn_member_rank").on(t.memberId, t.priorityRank)]
);

export const accounts = pgTable("accounts", {
  id: uuid("id").defaultRandom().primaryKey(),
  connectionId: uuid("connection_id")
    .references(() => pluggyConnections.id, { onDelete: "cascade" })
    .notNull(),
  memberId: uuid("member_id")
    .references(() => householdMembers.id, { onDelete: "cascade" })
    .notNull(),
  pluggyAccountId: text("pluggy_account_id").notNull().unique(),
  name: text("name").notNull(),
  accountType: text("account_type")
    .$type<"CHECKING" | "SAVINGS" | "CREDIT_CARD" | "PAYMENT">()
    .notNull(),
  lifecycleStatus: text("lifecycle_status")
    .$type<"ACTIVE" | "ARCHIVED">()
    .default("ACTIVE")
    .notNull(),
  balanceCents: bigint("balance_cents", { mode: "bigint" }).notNull(),
  creditLimitCents: bigint("credit_limit_cents", { mode: "bigint" }).default(0n).notNull(),
  availableLimitCents: bigint("available_limit_cents", { mode: "bigint" }).default(0n).notNull(),
  overdraftUsedCents: bigint("overdraft_used_cents", { mode: "bigint" }).default(0n).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const creditCardBills = pgTable("credit_card_bills", {
  id: uuid("id").defaultRandom().primaryKey(),
  accountId: uuid("account_id")
    .references(() => accounts.id, { onDelete: "cascade" })
    .notNull(),
  pluggyBillId: text("pluggy_bill_id").notNull().unique(),
  closingDate: date("closing_date").notNull(),
  dueDate: date("due_date").notNull(),
  totalAmountCents: bigint("total_amount_cents", { mode: "bigint" }).notNull(),
  minimumPaymentCents: bigint("minimum_payment_cents", { mode: "bigint" }).default(0n).notNull(),
  paidAmountCents: bigint("paid_amount_cents", { mode: "bigint" }).default(0n).notNull(),
  financeChargesCents: bigint("finance_charges_cents", { mode: "bigint" }).default(0n).notNull(),
  assignedCycleId: text("assigned_cycle_id").notNull(), // e.g. "2026-12"
  isPaidFull: boolean("is_paid_full").default(false).notNull(),
});

export const categories = pgTable("categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  isFixed: boolean("is_fixed").default(false).notNull(),
  irpfDeductibleType: text("irpf_deductible_type").$type<"NONE" | "HEALTH" | "EDUCATION" | "PGBL">().default("NONE").notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
});

export const budgetLimits = pgTable(
  "budget_limits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    categoryId: uuid("category_id")
      .references(() => categories.id, { onDelete: "cascade" })
      .notNull(),
    effectiveFromCycle: text("effective_from_cycle").notNull(), // Versioned per cycle so 2028 edits never alter 2026 history
    limitCents: bigint("limit_cents", { mode: "bigint" }).notNull(),
    warnThresholdPct: integer("warn_threshold_pct").default(80).notNull(),
  },
  (t) => [uniqueIndex("uq_budget_cat_cycle").on(t.categoryId, t.effectiveFromCycle)]
);

export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    accountId: uuid("account_id")
      .references(() => accounts.id, { onDelete: "cascade" })
      .notNull(),
    billId: uuid("bill_id").references(() => creditCardBills.id, { onDelete: "set null" }),
    pluggyTxId: text("pluggy_tx_id").notNull().unique(),
    txDate: date("tx_date").notNull(),
    amountCents: bigint("amount_cents", { mode: "bigint" }).notNull(), // Signed: positive inflow, negative outflow
    descriptionRaw: text("description_raw").notNull(),
    descriptionClean: text("description_clean").notNull(),
    mccCode: text("mcc_code"),
    counterpartyHmac: text("counterparty_hmac"),
    counterpartyMasked: text("counterparty_masked"),
    counterpartyCnpjCpfMasked: text("counterparty_doc_masked"),
    flowKind: text("flow_kind")
      .$type<
        | "INCOME_BASE"
        | "INCOME_EXTRA_CLT"
        | "FIXED_EXPENSE"
        | "VARIABLE_EXPENSE"
        | "INSTALLMENT"
        | "INTERNAL_TRANSFER"
        | "BILL_PAYMENT_NEUTRAL"
        | "INVESTMENT_FLOW"
      >()
      .notNull(),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    installmentNum: integer("installment_num"),
    installmentTotal: integer("installment_total"),
    needsReview: boolean("needs_review").default(false).notNull(),
    cycleId: text("cycle_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("idx_tx_cycle").on(t.cycleId, t.txDate),
    index("idx_tx_hmac").on(t.counterpartyHmac),
  ]
);

export const financialGoals = pgTable("financial_goals", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  targetCents: bigint("target_cents", { mode: "bigint" }).notNull(),
  targetDate: date("target_date"),
  isEmergencyFund: boolean("is_emergency_fund").default(false).notNull(),
  emergencyMonths: integer("emergency_months").default(6).notNull(),
  monthlyContributionTargetCents: bigint("monthly_contribution_target_cents", { mode: "bigint" }).default(0n).notNull(),
});

export const investments = pgTable("investments", {
  id: uuid("id").defaultRandom().primaryKey(),
  connectionId: uuid("connection_id")
    .references(() => pluggyConnections.id, { onDelete: "cascade" })
    .notNull(),
  memberId: uuid("member_id")
    .references(() => householdMembers.id, { onDelete: "cascade" })
    .notNull(),
  pluggyInvId: text("pluggy_inv_id").notNull().unique(),
  name: text("name").notNull(),
  assetClass: text("asset_class")
    .$type<"CDI_LIQUID" | "LCI_LCA" | "TESOURO_IPCA" | "FII_ETF" | "PREVIDENCIA">()
    .notNull(),
  grossCents: bigint("gross_cents", { mode: "bigint" }).notNull(),
  netCents: bigint("net_cents", { mode: "bigint" }).notNull(),
  indexer: text("indexer").$type<"CDI" | "IPCA" | "PRE" | "VARIABLE">().notNull(),
  rateBps: integer("rate_bps").notNull(), // e.g. 10200 = 102.00% of CDI; 645 = IPCA + 6.45%
  adminFeeBps: integer("admin_fee_bps").default(0).notNull(),
  isTaxExempt: boolean("is_tax_exempt").default(false).notNull(),
  liquidityDays: integer("liquidity_days").default(0).notNull(),
  maturityDate: date("maturity_date"),
  goalId: uuid("goal_id").references(() => financialGoals.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const investmentValuations = pgTable(
  "investment_valuations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    investmentId: uuid("investment_id")
      .references(() => investments.id, { onDelete: "cascade" })
      .notNull(),
    snapshotDate: date("snapshot_date").notNull(),
    grossCents: bigint("gross_cents", { mode: "bigint" }).notNull(),
    netCents: bigint("net_cents", { mode: "bigint" }).notNull(),
  },
  (t) => [uniqueIndex("uq_inv_val_date").on(t.investmentId, t.snapshotDate)]
);

export const payrollRules = pgTable("payroll_rules", {
  id: uuid("id").defaultRandom().primaryKey(),
  memberId: uuid("member_id")
    .references(() => householdMembers.id, { onDelete: "cascade" })
    .notNull(),
  label: text("label").notNull(),
  institutionCode: text("institution_code").notNull(),
  matcherPattern: text("matcher_pattern").notNull(),
  expectedCents: bigint("expected_cents", { mode: "bigint" }).notNull(),
  isExtraordinaryClt: boolean("is_extraordinary_clt").default(false).notNull(), // 13o salario, ferias, PLR
  effectiveFromCycle: text("effective_from_cycle").notNull(),
});

export const pixMemoryRules = pgTable("pix_memory_rules", {
  id: uuid("id").defaultRandom().primaryKey(),
  counterpartyHmac: text("counterparty_hmac").notNull().unique(),
  displayAlias: text("display_alias").notNull(),
  maskedDoc: text("masked_doc").notNull(),
  categoryId: uuid("category_id")
    .references(() => categories.id, { onDelete: "cascade" })
    .notNull(),
  flowKind: text("flow_kind").$type<"FIXED_EXPENSE" | "VARIABLE_EXPENSE" | "INTERNAL_TRANSFER">().notNull(),
  hitCount: integer("hit_count").default(1).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const creditScoreLogs = pgTable(
  "credit_score_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    memberId: uuid("member_id")
      .references(() => householdMembers.id, { onDelete: "cascade" })
      .notNull(),
    cycleId: text("cycle_id").notNull(),
    recordedAt: date("recorded_at").notNull(),
    serasaScore: integer("serasa_score").notNull(),
    spcScore: integer("spc_score").notNull(),
    positivoScore: integer("positivo_score").notNull(),
    utilizationBpsSnapshot: integer("utilization_bps_snapshot").notNull(),
    attributionSummary: jsonb("attribution_summary").notNull(),
  },
  (t) => [uniqueIndex("uq_score_member_cycle").on(t.memberId, t.cycleId)]
);

export const rawOpenFinanceVault = pgTable("raw_open_finance_vault", {
  id: uuid("id").defaultRandom().primaryKey(),
  source: text("source").$type<"PLUGGY_GET" | "IMPORT_OFX" | "IMPORT_CSV">().notNull(),
  externalId: text("external_id").notNull().unique(),
  payloadCompressedBase64: text("payload_compressed_base64").notNull(),
  ingestedAt: timestamp("ingested_at", { withTimezone: true }).defaultNow().notNull(),
});

export const irpfAnnualSnapshots = pgTable(
  "irpf_annual_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    taxYear: integer("tax_year").notNull(),
    memberId: uuid("member_id")
      .references(() => householdMembers.id, { onDelete: "cascade" })
      .notNull(),
    bensDireitosJson: jsonb("bens_direitos_json").notNull(),
    exemptYieldsCents: bigint("exempt_yields_cents", { mode: "bigint" }).notNull(),
    taxableExclusiveYieldsCents: bigint("taxable_exclusive_yields_cents", { mode: "bigint" }).notNull(),
    deductibleExpensesJson: jsonb("deductible_expenses_json").notNull(),
    frozenAt: timestamp("frozen_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("uq_irpf_year_member").on(t.taxYear, t.memberId)]
);

export const macroSeries = pgTable(
  "macro_series",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    seriesCode: text("series_code").$type<"CDI_12" | "IPCA_433" | "SELIC_432">().notNull(),
    refDate: date("ref_date").notNull(),
    valueNumeric: numeric("value_numeric", { precision: 12, scale: 6 }).notNull(),
  },
  (t) => [uniqueIndex("uq_macro_code_date").on(t.seriesCode, t.refDate)]
);

export const brHolidays = pgTable("br_holidays", {
  holidayDate: date("holiday_date").primaryKey(),
  name: text("name").notNull(),
  year: integer("year").notNull(),
});

export const cycleSnapshots = pgTable(
  "cycle_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cycleId: text("cycle_id").notNull(),
    scope: text("scope").$type<"hogar" | "tony" | "loli">().notNull(),
    payloadJson: jsonb("payload_json").notNull(),
    computedAt: timestamp("computed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("uq_snap_cycle_scope").on(t.cycleId, t.scope)]
);

export const pushSubscriptions = pgTable("push_subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  memberId: uuid("member_id")
    .references(() => householdMembers.id, { onDelete: "cascade" })
    .notNull(),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  authKey: text("auth_key").notNull(),
  deviceLabel: text("device_label").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
