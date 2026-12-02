import { resolveActiveCycleForDate } from "./calendar-clt";
import type { DomusDataset } from "./demo-dataset";

/**
 * Dataset limpio (cero datos ficticios) para producción en Supabase/Vercel
 * y estado inicial antes de conectar bancos o importar extractos.
 */
export function createEmptyDomusDataset(): DomusDataset {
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
      {
        id: "cat-vivienda",
        slug: "vivienda",
        name: "Vivienda y Condominio",
        isFixed: true,
        irpfDeductibleType: "NONE",
        budgetLimitCents: 0n,
        colorHex: "#24493A",
      },
      {
        id: "cat-mercado",
        slug: "mercado",
        name: "Supermercado y Hogar",
        isFixed: false,
        irpfDeductibleType: "NONE",
        budgetLimitCents: 0n,
        colorHex: "#2D6359",
      },
      {
        id: "cat-transporte",
        slug: "transporte",
        name: "Movilidad",
        isFixed: false,
        irpfDeductibleType: "NONE",
        budgetLimitCents: 0n,
        colorHex: "#86591A",
      },
      {
        id: "cat-salud",
        slug: "salud",
        name: "Salud y Farmacia",
        isFixed: false,
        irpfDeductibleType: "HEALTH",
        budgetLimitCents: 0n,
        colorHex: "#A1442F",
      },
      {
        id: "cat-servicios",
        slug: "servicios",
        name: "Servicios y General",
        isFixed: true,
        irpfDeductibleType: "NONE",
        budgetLimitCents: 0n,
        colorHex: "#5F5A53",
      },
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
