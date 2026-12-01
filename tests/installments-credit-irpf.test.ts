import { describe, expect, it } from "vitest";
import { evaluateMemberCreditHealth } from "../src/core/credit-health";
import { createCanonicalDomusDataset } from "../src/core/demo-dataset";
import { buildInstallmentStaircase } from "../src/core/installments";
import { generateIrpfAnnualReport } from "../src/core/irpf-engine";

describe("Escalera de Parcelas, 3 Scores CPF Cadastro Positivo e IRPF 31/12 (Tony y Loli)", () => {
  it("proyecta la caída progresiva de parcelas a 12 meses y detecta el mayor mes de alivio", () => {
    const ds = createCanonicalDomusDataset();
    const ladder = buildInstallmentStaircase(ds.installmentPlans, "2026-12", 1850000n, 12);

    expect(ladder.nextCycleCommittedCents).toBe(175000n);
    expect(ladder.steps[1]?.committedCents).toBe(127000n);
    expect(ladder.steps[1]?.freedDeltaCents).toBe(48000n);
    expect(ladder.bestReliefStep?.freedDeltaCents).toBe(54000n);
  });

  it("atribuye determinísticamente la mejora de Serasa, SPC y Consumidor Positivo para Tony", () => {
    const ds = createCanonicalDomusDataset();
    const res = evaluateMemberCreditHealth(
      "tony",
      ds.cards,
      0n,
      { cycleId: "2026-12", memberRole: "tony", serasa: 874, spc: 848, positivo: 882 },
      { cycleId: "2026-11", memberRole: "tony", serasa: 846, spc: 821, positivo: 858 },
      2400
    );

    expect(res.serasaDelta).toBe(28);
    expect(res.spcDelta).toBe(27);
    expect(res.positivoDelta).toBe(24);
    expect(res.consolidatedUtilizationBps).toBeLessThan(3000);
    expect(res.allBillsPaidFull).toBe(true);
  });

  it("genera el informe IRPF 31/12 para Tony y Loli", () => {
    const ds = createCanonicalDomusDataset();
    const repTony = generateIrpfAnnualReport(2026, "tony", ds.irpfPositions, ds.irpfDeductibles);

    expect(repTony.totalExemptYieldsCents).toBe(137300n);
    expect(repTony.bensEDireitos.every((b) => b.situacao3112AtualCents > 0n)).toBe(true);
    expect(repTony.deductibleHealthCents).toBe(1184000n);
  });
});
