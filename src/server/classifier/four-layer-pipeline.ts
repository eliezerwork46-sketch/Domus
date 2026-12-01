/**
 * Cascada de Clasificación de 4 Capas para Movimientos en Brasil:
 * - Capa 1 (Contabilidad Determinista): Conciliador estructural (PIX familiar neutro, boleto neutro, aporte ahorro, 13º vs nómina).
 * - Capa 2 (Memoria PIX HMAC-SHA256): Reglas personales O(1) indexadas por contraparte hasheada.
 * - Capa 3 (Diccionario Brasileño MCC & Comercios): Regex de alta cobertura local (Assaí, Nova Era, Bemol, Unimed, Drogasil, Vivo, etc.).
 * - Capa 4 (Gemini 2.5 Flash vía @google/genai con stripPiiForClassifier): SOLO para comercios ambiguos desconocidos,
 *   usando JSON Schema estricto y cero prosa generativa.
 */

import { GoogleGenAI, Type } from "@google/genai";
import {
  classifyStructuralFlow,
  type FlowKind,
  type PayrollMatcher,
  type ReconcilableTx,
} from "../../core/reconciler";
import { stripPiiForClassifier } from "../crypto/vault-crypto";

export interface PixMemoryLookupEntry {
  counterpartyHmac: string;
  displayAlias: string;
  categorySlug: string;
  flowKind: "FIXED_EXPENSE" | "VARIABLE_EXPENSE" | "INTERNAL_TRANSFER";
}

export interface ClassifiedTxOutput {
  id: string;
  flowKind: FlowKind;
  categorySlug: string;
  descriptionClean: string;
  needsReview: boolean;
  resolvedByLayer: 1 | 2 | 3 | 4 | 0;
}

const BRAZIL_MERCHANT_DICTIONARY: readonly {
  pattern: RegExp;
  categorySlug: string;
  cleanLabel?: string;
  isFixed?: boolean;
}[] = [
  { pattern: /\b(ASSAI|ATACADAO|NOVA\s*ERA|SUPERMERCADO\s*DB|CARREFOUR|PAO\s*DE\s*ACUCAR|RODRIGUES)\b/i, categorySlug: "supermercado" },
  { pattern: /\b(IMOBILIARIA|ALUGUEL|QUINTOANDAR|CONDOMINIO)\b/i, categorySlug: "vivienda", isFixed: true },
  { pattern: /\b(BEMOL|LEROY\s*MERLIN|TOK\s*STOK|CASAS\s*BAHIA|MAGALU)\b/i, categorySlug: "vivienda" },
  { pattern: /\b(UNIMED|HAPVIDA|BRADESCO\s*SAUDE|AMIL|SULAMERICA)\b/i, categorySlug: "salud", isFixed: true },
  { pattern: /\b(DROGASIL|DROGA\s*RAIA|PAGUE\s*MENOS|SANTO\s*REMEDIO|PANVEL|FARMACIA)\b/i, categorySlug: "salud" },
  { pattern: /\b(UBER|99APP|99\*|SHELL|IPIRANGA|PETROBRAS|POSTO|SEM\s*PARAR|VELOE)\b/i, categorySlug: "transporte" },
  { pattern: /\b(UNIVERSIDADE|FACULDADE|POS\s*GRADUACAO|ESCOLA|COLEGIO|ALURA|COURSERA)\b/i, categorySlug: "educacion", isFixed: true },
  { pattern: /\b(IFOOD|RAPPI|COCO\s*BAMBU|OUTBACK|MADERO|RESTAURANTE|PADARIA|LATAM|AZUL|GOL\s*LINHAS|CINEMARK)\b/i, categorySlug: "ocio" },
  { pattern: /\b(VIVO|CLARO|TIM\s*S\.?A|AMAZONAS\s*ENERGIA|EQUATORIAL|ENEL|AGUAS\s*DE|AMAZON\s*PRIME|SPOTIFY|NETFLIX)\b/i, categorySlug: "servicios", isFixed: true },
];

const VALID_CATEGORY_SLUGS = [
  "vivienda",
  "supermercado",
  "salud",
  "transporte",
  "educacion",
  "ocio",
  "servicios",
] as const;

export function classifyWithLocalLayers(
  tx: ReconcilableTx,
  familyMemberHmacs: ReadonlySet<string>,
  payrollRules: readonly PayrollMatcher[],
  pixMemoryMap: ReadonlyMap<string, PixMemoryLookupEntry>
): ClassifiedTxOutput | null {
  // Capa 2 primero si existe regla explícita guardada por el usuario para esa contraparte PIX
  if (tx.counterpartyHmac) {
    const savedRule = pixMemoryMap.get(tx.counterpartyHmac);
    if (savedRule) {
      return {
        id: tx.id,
        flowKind: savedRule.flowKind,
        categorySlug: savedRule.categorySlug,
        descriptionClean: savedRule.displayAlias,
        needsReview: false,
        resolvedByLayer: 2,
      };
    }
  }

  // Capa 1: Flujos contables estructurales (PIX familiar, pago de factura neutro, inversión, nómina CLT, 13º)
  const structural = classifyStructuralFlow(tx, familyMemberHmacs, payrollRules);
  if (
    structural === "INTERNAL_TRANSFER" ||
    structural === "BILL_PAYMENT_NEUTRAL" ||
    structural === "INVESTMENT_FLOW" ||
    structural === "INCOME_BASE" ||
    structural === "INCOME_EXTRA_CLT"
  ) {
    return {
      id: tx.id,
      flowKind: structural,
      categorySlug: "servicios",
      descriptionClean: tx.descriptionRaw.trim(),
      needsReview: false,
      resolvedByLayer: 1,
    };
  }

  // Capa 3: Diccionario local brasileño de comercios y MCC
  for (const rule of BRAZIL_MERCHANT_DICTIONARY) {
    if (rule.pattern.test(tx.descriptionRaw)) {
      const flowKind: FlowKind =
        tx.isCreditCardTx && tx.installmentTotal && tx.installmentTotal > 1
          ? "INSTALLMENT"
          : rule.isFixed
            ? "FIXED_EXPENSE"
            : "VARIABLE_EXPENSE";
      return {
        id: tx.id,
        flowKind,
        categorySlug: rule.categorySlug,
        descriptionClean: rule.cleanLabel ?? tx.descriptionRaw.trim(),
        needsReview: false,
        resolvedByLayer: 3,
      };
    }
  }

  // Si es un PIX a persona/tercero desconocido sin regla previa, pedimos confirmación humana rápida en 1 toque
  if (/\bPIX\b/i.test(tx.descriptionRaw)) {
    return {
      id: tx.id,
      flowKind: "VARIABLE_EXPENSE",
      categorySlug: "servicios",
      descriptionClean: tx.descriptionRaw.trim(),
      needsReview: true,
      resolvedByLayer: 0,
    };
  }

  return null; // Pasa a Capa 4 (Gemini Flash con stripPII)
}

export async function runFourLayerClassificationBatch(params: {
  transactions: readonly ReconcilableTx[];
  familyMemberHmacs: ReadonlySet<string>;
  payrollRules: readonly PayrollMatcher[];
  pixMemoryMap: ReadonlyMap<string, PixMemoryLookupEntry>;
  geminiApiKey?: string;
}): Promise<ClassifiedTxOutput[]> {
  const outputs = new Map<string, ClassifiedTxOutput>();
  const unresolvedForAi: { id: string; sanitizedText: string; isInstallment: boolean }[] = [];

  for (const tx of params.transactions) {
    const localHit = classifyWithLocalLayers(
      tx,
      params.familyMemberHmacs,
      params.payrollRules,
      params.pixMemoryMap
    );
    if (localHit) {
      outputs.set(tx.id, localHit);
    } else {
      unresolvedForAi.push({
        id: tx.id,
        sanitizedText: stripPiiForClassifier(tx.descriptionRaw),
        isInstallment: Boolean(tx.isCreditCardTx && tx.installmentTotal && tx.installmentTotal > 1),
      });
    }
  }

  const apiKey = params.geminiApiKey ?? process.env.GEMINI_API_KEY;
  if (unresolvedForAi.length > 0 && apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: JSON.stringify(
          unresolvedForAi.map((u) => ({ id: u.id, merchant: u.sanitizedText }))
        ),
        config: {
          systemInstruction:
            "Clasifica comercios bancarios de Brasil en una categoría exacta y devuelve un nombre comercial limpio corto en español o portugués comercial. Cero explicaciones.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                categorySlug: {
                  type: Type.STRING,
                  enum: [...VALID_CATEGORY_SLUGS],
                },
                cleanName: { type: Type.STRING },
                confidence: { type: Type.NUMBER },
              },
              required: ["id", "categorySlug", "cleanName", "confidence"],
            },
          },
        },
      });

      const parsed = JSON.parse(response.text ?? "[]") as {
        id: string;
        categorySlug: string;
        cleanName: string;
        confidence: number;
      }[];

      for (const item of parsed) {
        const orig = unresolvedForAi.find((u) => u.id === item.id);
        if (!orig) continue;
        const validSlug = (VALID_CATEGORY_SLUGS as readonly string[]).includes(item.categorySlug)
          ? item.categorySlug
          : "servicios";
        outputs.set(item.id, {
          id: item.id,
          flowKind: orig.isInstallment ? "INSTALLMENT" : "VARIABLE_EXPENSE",
          categorySlug: validSlug,
          descriptionClean: item.cleanName.slice(0, 64),
          needsReview: item.confidence < 0.72,
          resolvedByLayer: 4,
        });
      }
    } catch {
      // Fallback determinista seguro si no hay red o cuota gratuita agotada
    }
  }

  for (const pending of unresolvedForAi) {
    if (!outputs.has(pending.id)) {
      outputs.set(pending.id, {
        id: pending.id,
        flowKind: pending.isInstallment ? "INSTALLMENT" : "VARIABLE_EXPENSE",
        categorySlug: "servicios",
        descriptionClean: pending.sanitizedText || "Movimiento por clasificar",
        needsReview: true,
        resolvedByLayer: 0,
      });
    }
  }

  return params.transactions.map((t) => outputs.get(t.id)!);
}
