/**
 * Conector Oficial Open Finance Brasil vía Meu Pluggy (Opción 1 Aprobada — Costo R$ 0 y Cero Riesgo de Cuota):
 * - Sincronización diaria 06:30 BRT usando EXCLUSIVAMENTE llamadas GET sobre la caché de Pluggy (0 tokens BCB gastados).
 * - Primera conexión de banco activo: descarga retroactiva desde llegada a Brasil (2026-02-01).
 * - Rutina diaria posterior: ventana incremental de solapamiento de 3 días (from = lastSync - 3d) con upsert idempotente.
 * - Flujo "Importar y Archivar" para bancos antiguos (Caixa -> Inter -> Conta Bemol -> Stone/TON):
 *   descarga historial completo, comprime JSON crudo en raw_open_finance_vault, marca ARCHIVED y libera cupo en Pluggy.
 */

import { getInstitutionByCode, getInstitutionsForMember, type MemberRole } from "../../core/institutions";
import { brlToCents } from "../../core/money";
import { compressRawPayload, decryptPluggySecret, type EncryptedEnvelope } from "../crypto/vault-crypto";

const PLUGGY_BASE_URL = "https://api.pluggy.ai";
const BRAZIL_ARRIVAL_START_DATE = "2025-01-01";

export interface PluggyAccountPayload {
  id: string;
  name: string;
  type: "BANK" | "CREDIT";
  subtype: string;
  balance: number;
  creditData?: {
    creditLimit?: number;
    availableCreditLimit?: number;
  };
  bankData?: {
    overdraftUsedLimit?: number;
  };
}

export interface PluggyTransactionPayload {
  id: string;
  accountId: string;
  date: string;
  description: string;
  descriptionRaw?: string;
  amount: number;
  category?: string;
  merchant?: {
    name?: string;
    cnpj?: string;
    category?: string;
  };
  paymentData?: {
    payer?: { documentNumber?: { value?: string } };
    receiver?: { documentNumber?: { value?: string } };
  };
  creditCardMetadata?: {
    installmentNumber?: number;
    totalInstallments?: number;
    billId?: string;
  };
}

export interface PluggyInvestmentPayload {
  id: string;
  name: string;
  type: string;
  subtype?: string;
  balance: number;
  amountOriginal?: number;
  rate?: number;
  rateType?: string;
  annualRate?: number;
  dueDate?: string;
}

export interface NormalizedSyncBatch {
  institutionCode: string;
  memberRole: MemberRole;
  lifecycleAfterSync: "ACTIVE" | "ARCHIVED";
  accounts: {
    pluggyAccountId: string;
    name: string;
    accountType: "CHECKING" | "SAVINGS" | "CREDIT_CARD" | "PAYMENT";
    balanceCents: bigint;
    creditLimitCents: bigint;
    availableLimitCents: bigint;
    overdraftUsedCents: bigint;
  }[];
  transactions: {
    pluggyTxId: string;
    pluggyAccountId: string;
    txDate: string;
    amountCents: bigint;
    descriptionRaw: string;
    counterpartyDocRaw: string | null;
    installmentNum: number | null;
    installmentTotal: number | null;
    rawVaultCompressed: string;
  }[];
  investments: {
    pluggyInvId: string;
    name: string;
    grossCents: bigint;
    netCents: bigint;
    rateBps: number;
    rawVaultCompressed: string;
  }[];
  freedPluggySlot: boolean;
}

export function computeIncrementalFromDate(lastSyncedAt: Date | null): string {
  if (!lastSyncedAt) {
    return BRAZIL_ARRIVAL_START_DATE;
  }
  // Solapamiento seguro de 3 días para capturar liquidaciones de tarjeta sin pedir historial largo
  const overlapMs = lastSyncedAt.getTime() - 3 * 86400000;
  const dt = new Date(overlapMs);
  const iso = dt.toISOString().slice(0, 10);
  return iso < BRAZIL_ARRIVAL_START_DATE ? BRAZIL_ARRIVAL_START_DATE : iso;
}

export function assertAllowedInstitutionForMember(memberRole: MemberRole, institutionCode: string): void {
  const allowed = getInstitutionsForMember(memberRole);
  const hit = allowed.find((inst) => inst.code === institutionCode);
  if (!hit) {
    const inst = getInstitutionByCode(institutionCode);
    throw new Error(
      `La entidad ${inst?.shortName ?? institutionCode} no está habilitada para el perfil '${memberRole}' según la jerarquía familiar configurada.`
    );
  }
}

export class MeuPluggyConnector {
  private readonly fetchImpl: typeof fetch;

  constructor(fetchImpl: typeof fetch = fetch) {
    this.fetchImpl = fetchImpl;
  }

  async authenticate(clientId: string, clientSecret: string): Promise<string> {
    const res = await this.fetchImpl(`${PLUGGY_BASE_URL}/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, clientSecret }),
    });
    if (!res.ok) {
      throw new Error(`Fallo de autenticación Meu Pluggy (HTTP ${res.status})`);
    }
    const data = (await res.json()) as { apiKey: string };
    return data.apiKey;
  }

  async authenticateFromEncryptedPair(
    clientIdPlain: string,
    secretEnvelope: EncryptedEnvelope,
    masterKeyHex?: string
  ): Promise<string> {
    const clientSecret = decryptPluggySecret(secretEnvelope, masterKeyHex);
    return this.authenticate(clientIdPlain, clientSecret);
  }

  private async getJson<T>(path: string, apiKey: string): Promise<T> {
    // Regla de oro Opción 1: SOLO método GET en sincronizaciones para jamás quemar tokens de actualización forzada
    const res = await this.fetchImpl(`${PLUGGY_BASE_URL}${path}`, {
      method: "GET",
      headers: {
        "X-API-KEY": apiKey,
        Accept: "application/json",
      },
    });
    if (!res.ok) {
      throw new Error(`Error GET ${path} en Pluggy (HTTP ${res.status})`);
    }
    return (await res.json()) as T;
  }

  async fetchPaginatedTransactions(
    apiKey: string,
    accountId: string,
    fromIsoDate: string
  ): Promise<PluggyTransactionPayload[]> {
    const collected: PluggyTransactionPayload[] = [];
    let page = 1;
    let totalPages = 1;

    while (page <= totalPages) {
      const resp = await this.getJson<{
        results: PluggyTransactionPayload[];
        totalPages: number;
      }>(`/transactions?accountId=${encodeURIComponent(accountId)}&from=${fromIsoDate}&pageSize=500&page=${page}`, apiKey);

      collected.push(...resp.results);
      totalPages = resp.totalPages || 1;
      page += 1;
    }

    return collected;
  }

  /**
   * Espera pasivamente hasta ~10s si Pluggy aun esta en estado UPDATING tras onSuccess.
   */
  async waitForItemReady(apiKey: string, pluggyItemId: string): Promise<void> {
    const maxAttempts = 5;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const item = await this.getJson<{ status?: string }>(
          `/items/${encodeURIComponent(pluggyItemId)}`,
          apiKey
        );
        if (item.status !== "UPDATING") {
          return;
        }
      } catch {
        return;
      }
      if (attempt < maxAttempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
  }

  /**
   * Sincroniza en modo lectura pasiva (06:30 BRT) un banco activo (Nubank, BB o Santander).
   */
  async syncActiveItemIncremental(params: {
    apiKey: string;
    pluggyItemId: string;
    institutionCode: string;
    memberRole: MemberRole;
    lastSyncedAt: Date | null;
  }): Promise<NormalizedSyncBatch> {
    assertAllowedInstitutionForMember(params.memberRole, params.institutionCode);
    const fromDate = computeIncrementalFromDate(params.lastSyncedAt);

    await this.waitForItemReady(params.apiKey, params.pluggyItemId);

    const accountsResp = await this.getJson<{ results: PluggyAccountPayload[] }>(
      `/accounts?itemId=${encodeURIComponent(params.pluggyItemId)}`,
      params.apiKey
    );

    let investmentsResp: { results: PluggyInvestmentPayload[] } = { results: [] };
    try {
      investmentsResp = await this.getJson<{ results: PluggyInvestmentPayload[] }>(
        `/investments?itemId=${encodeURIComponent(params.pluggyItemId)}`,
        params.apiKey
      );
    } catch {
      investmentsResp = { results: [] };
    }

    const normalizedAccounts = accountsResp.results.map((acc) => ({
      pluggyAccountId: acc.id,
      name: acc.name,
      accountType: (acc.type === "CREDIT"
        ? "CREDIT_CARD"
        : acc.subtype === "SAVINGS_ACCOUNT"
          ? "SAVINGS"
          : "CHECKING") as "CHECKING" | "SAVINGS" | "CREDIT_CARD" | "PAYMENT",
      balanceCents: brlToCents(acc.balance ?? 0),
      creditLimitCents: brlToCents(acc.creditData?.creditLimit ?? 0),
      availableLimitCents: brlToCents(acc.creditData?.availableCreditLimit ?? 0),
      overdraftUsedCents: brlToCents(acc.bankData?.overdraftUsedLimit ?? 0),
    }));

    const normalizedTxs: NormalizedSyncBatch["transactions"] = [];
    for (const acc of accountsResp.results) {
      let rawTxs: PluggyTransactionPayload[] = [];
      try {
        rawTxs = await this.fetchPaginatedTransactions(params.apiKey, acc.id, fromDate);
      } catch {
        rawTxs = [];
      }
      for (const tx of rawTxs) {
        const docRaw =
          tx.paymentData?.receiver?.documentNumber?.value ??
          tx.paymentData?.payer?.documentNumber?.value ??
          tx.merchant?.cnpj ??
          null;

        normalizedTxs.push({
          pluggyTxId: tx.id,
          pluggyAccountId: acc.id,
          txDate: tx.date.slice(0, 10),
          amountCents: brlToCents(tx.amount),
          descriptionRaw: tx.descriptionRaw ?? tx.description,
          counterpartyDocRaw: docRaw,
          installmentNum: tx.creditCardMetadata?.installmentNumber ?? null,
          installmentTotal: tx.creditCardMetadata?.totalInstallments ?? null,
          rawVaultCompressed: compressRawPayload(tx),
        });
      }
    }

    const normalizedInvestments = investmentsResp.results.map((inv) => ({
      pluggyInvId: inv.id,
      name: inv.name,
      grossCents: brlToCents(inv.amountOriginal ?? inv.balance ?? 0),
      netCents: brlToCents(inv.balance ?? 0),
      rateBps: Math.round((inv.rate ?? inv.annualRate ?? 100) * 100),
      rawVaultCompressed: compressRawPayload(inv),
    }));

    return {
      institutionCode: params.institutionCode,
      memberRole: params.memberRole,
      lifecycleAfterSync: "ACTIVE",
      accounts: normalizedAccounts,
      transactions: normalizedTxs,
      investments: normalizedInvestments,
      freedPluggySlot: false,
    };
  }

  /**
   * Flujo "Importar y Archivar Banco Antiguo" (Caixa -> Inter -> Conta Bemol -> Stone / TON):
   * 1. Descarga todo el historial desde llegada a Brasil (2026-02-01).
   * 2. Persiste en Domus como ARCHIVED (conservado para siempre en SQL y respaldos 3-2-1).
   * 3. Elimina el Item de Meu Pluggy para liberar de inmediato el cupo gratuito (máx 5 bancos).
   */
  async importAndArchiveHistoricalBank(params: {
    apiKey: string;
    pluggyItemId: string;
    institutionCode: "CAIXA" | "INTER" | "BEMOL" | "STONE";
    memberRole: MemberRole;
    deleteFromPluggyAfterImport?: boolean;
  }): Promise<NormalizedSyncBatch> {
    assertAllowedInstitutionForMember(params.memberRole, params.institutionCode);

    const batch = await this.syncActiveItemIncremental({
      apiKey: params.apiKey,
      pluggyItemId: params.pluggyItemId,
      institutionCode: params.institutionCode,
      memberRole: params.memberRole,
      lastSyncedAt: null, // Fuerza barrido histórico completo desde Febrero 2026
    });

    let freedSlot = false;
    if (params.deleteFromPluggyAfterImport !== false) {
      const delRes = await this.fetchImpl(
        `${PLUGGY_BASE_URL}/items/${encodeURIComponent(params.pluggyItemId)}`,
        {
          method: "DELETE",
          headers: { "X-API-KEY": params.apiKey },
        }
      );
      freedSlot = delRes.ok;
    }

    return {
      ...batch,
      lifecycleAfterSync: "ARCHIVED",
      freedPluggySlot: freedSlot,
    };
  }
}
