import { describe, expect, it } from "vitest";
import { createCanonicalDomusDataset } from "../src/core/demo-dataset";
import { getInstitutionsForMember } from "../src/core/institutions";
import { brlToCents, centsToParts, computeRealReturnBps } from "../src/core/money";
import { buildDashboardSnapshot } from "../src/core/snapshot-builder";

describe("Aritmética BIGINT, Cuentas de Tony y Loli y Conciliador Anti-Doble Conteo", () => {
  it("convierte reales a centavos BIGINT sin error de coma flotante IEEE-754", () => {
    const a = brlToCents("0,10");
    const b = brlToCents("0,20");
    expect(a + b).toBe(30n);
    expect(centsToParts(15634000n).full).toBe("R$ 156.340,00");
  });

  it("calcula el rendimiento real descontando IPCA mediante la ecuación exacta de Fisher", () => {
    expect(computeRealReturnBps(1165, 458)).toBe(676);
  });

  it("asigna los bancos de Tony y Loli sin archivar ninguno y restringe Santander y Conta Bemol a Tony", () => {
    const banksTony = getInstitutionsForMember("tony").map((i) => i.code);
    const banksLoli = getInstitutionsForMember("loli").map((i) => i.code);
    expect(banksTony).toEqual(["NU", "BB", "SAN", "CAIXA", "INTER", "BEMOL", "STONE"]);
    expect(banksLoli).toEqual(["NU", "BB", "CAIXA", "INTER", "STONE"]);
  });

  it("neutraliza PIX entre Tony y Loli en Hogar, calcula pasteles HomeBank y separa el 13º salário CLT", () => {
    const ds = createCanonicalDomusDataset();
    const hogar = buildDashboardSnapshot(ds, "hogar", "ciclo");
    const tony = buildDashboardSnapshot(ds, "tony", "ciclo");
    const loli = buildDashboardSnapshot(ds, "loli", "ciclo");

    expect(hogar.pulse.incomeBase.cents).toBe("1850000");
    expect(hogar.pulse.incomeExtraClt.cents).toBe("620000");
    expect(hogar.pulse.internalTransferNet.cents).toBe("0");
    expect(tony.pulse.internalTransferNet.cents).toBe("-150000");
    expect(loli.pulse.internalTransferNet.cents).toBe("150000");
    expect(hogar.pulse.neutralizedBoletos.cents).toBe("284000");
    expect(hogar.wealth.netWorth.cents).toBe("15756000");

    // Verifica respuestas inmediatas de Pantalla 1 (Liquidez, Cuentas Activas, Ahorros y Tarjetas)
    expect(hogar.coupleOverview.activeChecking.tony.cents).toBe("1159450");
    expect(hogar.coupleOverview.activeChecking.loli.cents).toBe("614525");
    expect(hogar.coupleOverview.activeChecking.combined.cents).toBe("1773975");
    expect(hogar.coupleOverview.savings.tony.cents).toBe("9262025");
    expect(hogar.coupleOverview.savings.loli.cents).toBe("4720000");
    expect(hogar.coupleOverview.savings.combined.cents).toBe("13982025");
    expect(hogar.coupleOverview.totalMoney.combined.cents).toBe("15756000");

    expect(hogar.coupleOverview.creditSummary.tony.limit.cents).toBe("4100000");
    expect(hogar.coupleOverview.creditSummary.loli.limit.cents).toBe("1900000");
    expect(hogar.coupleOverview.creditSummary.combined.thisMonth.cents).toBe("714000");
    expect(hogar.coupleOverview.creditSummary.combined.futureMonths.cents).toBe("524000");

    const noCreditBars = hogar.coupleOverview.bankStackedBars.filter((b) => !b.hasCreditLine);
    expect(noCreditBars.length).toBe(4);
    expect(noCreditBars.every((b) => b.utilizationLabel === "Sin crédito")).toBe(true);

    // Verifica que Aluguel de la casa y Alquiler de moto aparecen en el pastel estilo HomeBank
    const expLabels = hogar.budgets.expensePieByDescription.map((s) => s.label);
    expect(expLabels).toContain("Aluguel de la casa");
    expect(expLabels).toContain("Alquiler de moto");
  });
});
