/**
 * Motor Auxiliar para Declaração Anual de Imposto de Renda Pessoa Física (IRPF — Receita Federal Brasil):
 * - Bens e Direitos: Saldos exactos al 31/12/(Año-1) vs 31/12/(Año) agrupados por CNPJ bancario y código Receita.
 * - Rendimentos Isentos e Não Tributáveis (LCI/LCA, Poupança, Dividendos FIIs).
 * - Rendimentos Sujeitos à Tributação Exclusiva/Definitiva (CDB, RDB/Caixinhas, Tesouro Direto).
 * - Pagamentos Efetuados Deducibles (Salud, Educación, Previdência PGBL).
 * Incluye tanto bancos actuales (Nubank, BB, Santander) como bancos históricos archivados (Caixa, Inter, Bemol, Stone/TON).
 */

import { getInstitutionByCode, type MemberRole } from "./institutions";

export interface IrpfPositionSnapshot {
  memberRole: MemberRole;
  institutionCode: string;
  itemDescription: string;
  receitaGroupCode: "01" | "04" | "07" | "99"; // 01:Depósito/CC, 04:Aplicações Renda Fixa, 07:Fundos/FIIs, 99:Outros/VGBL
  receitaItemCode: string; // ej. "01" Conta Corrente, "02" Títulos Isentos LCI, "03" Títulos Tributados CDB/Tesouro, "03" FIIs
  balancePrevYearEndCents: bigint; // 31/12/(taxYear-1) — R$ 0 si llegó a Brasil en Febrero de taxYear
  balanceCurrYearEndCents: bigint; // 31/12/(taxYear)
  exemptYieldsYearCents: bigint;
  taxableExclusiveYieldsYearCents: bigint;
}

export interface IrpfDeductiblePayment {
  memberRole: MemberRole;
  deductibleType: "HEALTH" | "EDUCATION" | "PGBL";
  providerName: string;
  providerDocMasked: string;
  amountCents: bigint;
}

export interface IrpfBensEDireitosRow {
  grupo: string;
  codigo: string;
  cnpjFonte: string;
  instituicao: string;
  discriminacaoSugerida: string;
  situacao3112AnteriorCents: bigint;
  situacao3112AtualCents: bigint;
}

export interface IrpfAnnualReport {
  taxYear: number;
  memberRole: MemberRole;
  bensEDireitos: IrpfBensEDireitosRow[];
  totalExemptYieldsCents: bigint;
  totalTaxableExclusiveYieldsCents: bigint;
  deductibleHealthCents: bigint;
  deductibleEducationCents: bigint;
  deductiblePgblCents: bigint;
  deductibleItems: IrpfDeductiblePayment[];
}

export function generateIrpfAnnualReport(
  taxYear: number,
  memberRole: MemberRole,
  positions: readonly IrpfPositionSnapshot[],
  deductibles: readonly IrpfDeductiblePayment[]
): IrpfAnnualReport {
  const memberPositions = positions.filter((p) => p.memberRole === memberRole);
  const memberDeductibles = deductibles.filter((d) => d.memberRole === memberRole);

  const bensEDireitos: IrpfBensEDireitosRow[] = [];
  let totalExemptYieldsCents = 0n;
  let totalTaxableExclusiveYieldsCents = 0n;

  for (const pos of memberPositions) {
    totalExemptYieldsCents += pos.exemptYieldsYearCents;
    totalTaxableExclusiveYieldsCents += pos.taxableExclusiveYieldsYearCents;

    // Cuentas cerradas/archivadas con saldo R$ 0 en ambos cierres 31/12 pero con rendimientos sí suman rendimientos sin ensuciar Bens e Direitos vacíos
    if (pos.balancePrevYearEndCents === 0n && pos.balanceCurrYearEndCents === 0n) {
      continue;
    }

    const inst = getInstitutionByCode(pos.institutionCode);
    const cnpj = inst?.cnpj ?? "00.000.000/0001-00";
    const instName = inst?.name ?? pos.institutionCode;

    bensEDireitos.push({
      grupo: pos.receitaGroupCode,
      codigo: pos.receitaItemCode,
      cnpjFonte: cnpj,
      instituicao: instName,
      discriminacaoSugerida: `${pos.itemDescription} — ${instName} (CNPJ ${cnpj})`,
      situacao3112AnteriorCents: pos.balancePrevYearEndCents,
      situacao3112AtualCents: pos.balanceCurrYearEndCents,
    });
  }

  let deductibleHealthCents = 0n;
  let deductibleEducationCents = 0n;
  let deductiblePgblCents = 0n;

  for (const d of memberDeductibles) {
    if (d.deductibleType === "HEALTH") deductibleHealthCents += d.amountCents;
    else if (d.deductibleType === "EDUCATION") deductibleEducationCents += d.amountCents;
    else if (d.deductibleType === "PGBL") deductiblePgblCents += d.amountCents;
  }

  return {
    taxYear,
    memberRole,
    bensEDireitos,
    totalExemptYieldsCents,
    totalTaxableExclusiveYieldsCents,
    deductibleHealthCents,
    deductibleEducationCents,
    deductiblePgblCents,
    deductibleItems: [...memberDeductibles],
  };
}
