export type MemberRole = "tony" | "loli";

export interface InstitutionSpec {
  code: "NU" | "BB" | "SAN" | "CAIXA" | "INTER" | "BEMOL" | "STONE";
  name: string;
  shortName: string;
  cnpj: string;
  compeCode: string;
  brandDotHex: string;
  priorityRank: number;
  syncLivePluggy: boolean;
  allowedRoles: readonly MemberRole[];
}

/**
 * Catálogo unificado de bancos de Tony y Loli (sin archivar ninguno en la vista):
 * Prioridad principal: 1. Nubank -> 2. Banco do Brasil -> 3. Santander (solo Tony)
 * Otras cuentas del historial: 4. Caixa -> 5. Inter -> 6. Conta Bemol (solo Tony) -> 7. Stone / TON
 */
export const INSTITUTIONS_CATALOG: readonly InstitutionSpec[] = [
  {
    code: "NU",
    name: "Nu Pagamentos S.A. (Nubank)",
    shortName: "Nubank",
    cnpj: "18.236.120/0001-58",
    compeCode: "260",
    brandDotHex: "#A855F7",
    priorityRank: 1,
    syncLivePluggy: true,
    allowedRoles: ["tony", "loli"],
  },
  {
    code: "BB",
    name: "Banco do Brasil S.A.",
    shortName: "Banco do Brasil",
    cnpj: "00.000.000/0001-91",
    compeCode: "001",
    brandDotHex: "#FACC15",
    priorityRank: 2,
    syncLivePluggy: true,
    allowedRoles: ["tony", "loli"],
  },
  {
    code: "SAN",
    name: "Banco Santander (Brasil) S.A.",
    shortName: "Santander",
    cnpj: "90.400.888/0001-42",
    compeCode: "033",
    brandDotHex: "#EF4444",
    priorityRank: 3,
    syncLivePluggy: true,
    allowedRoles: ["tony"], // Loli no tiene cuenta Santander
  },
  {
    code: "CAIXA",
    name: "Caixa Econômica Federal",
    shortName: "Caixa",
    cnpj: "00.360.305/0001-04",
    compeCode: "104",
    brandDotHex: "#38BDF8",
    priorityRank: 4,
    syncLivePluggy: false,
    allowedRoles: ["tony", "loli"],
  },
  {
    code: "INTER",
    name: "Banco Inter S.A.",
    shortName: "Inter",
    cnpj: "00.416.968/0001-01",
    compeCode: "077",
    brandDotHex: "#FB923C",
    priorityRank: 5,
    syncLivePluggy: false,
    allowedRoles: ["tony", "loli"],
  },
  {
    code: "BEMOL",
    name: "Conta Bemol (Bemol Digital)",
    shortName: "Conta Bemol",
    cnpj: "04.064.747/0001-09",
    compeCode: "461",
    brandDotHex: "#3B82F6",
    priorityRank: 6,
    syncLivePluggy: false,
    allowedRoles: ["tony"], // Loli no tiene Conta Bemol
  },
  {
    code: "STONE",
    name: "Stone Instituição de Pagamento S.A. (TON)",
    shortName: "Stone / TON",
    cnpj: "16.501.555/0001-57",
    compeCode: "197",
    brandDotHex: "#22C55E",
    priorityRank: 7,
    syncLivePluggy: false,
    allowedRoles: ["tony", "loli"],
  },
] as const;

export function getInstitutionsForMember(role: MemberRole, onlyLivePluggy?: boolean): InstitutionSpec[] {
  return INSTITUTIONS_CATALOG.filter(
    (inst) =>
      inst.allowedRoles.includes(role) &&
      (onlyLivePluggy === undefined || inst.syncLivePluggy === onlyLivePluggy)
  ).sort((a, b) => a.priorityRank - b.priorityRank);
}

export function getInstitutionByCode(code: string): InstitutionSpec | undefined {
  return INSTITUTIONS_CATALOG.find((i) => i.code === code);
}

export function formatMemberDisplayName(role: MemberRole): string {
  return role === "tony" ? "Tony" : "Loli";
}
