import { describe, expect, it } from "vitest";
import {
  computeFifthBusinessDayClt,
  getCycleWindowForMonth,
  resolveActiveCycleForDate,
} from "../src/core/calendar-clt";

describe("Calendario Salarial Oficial CLT Brasil (5º Día Útil incluyendo sábados)", () => {
  it("calcula el sábado 05/12/2026 como 5º día útil de diciembre 2026 (martes 1 a sábado 5)", () => {
    expect(computeFifthBusinessDayClt(2026, 12)).toBe("2026-12-05");
  });

  it("salta el feriado nacional del 1 de enero y el domingo 4 en enero 2027 -> 07/01/2027", () => {
    // Ene 2027: Vie 1 (Feriado), Sáb 2 (1º), Dom 3 (no), Lun 4 (2º), Mar 5 (3º), Mié 6 (4º), Jue 7 (5º)
    expect(computeFifthBusinessDayClt(2027, 1)).toBe("2027-01-07");
  });

  it("salta el feriado de Finados (02/11/2026 lunes) y domingo 01/11 en noviembre 2026 -> 07/11/2026", () => {
    // Nov 2026: Dom 1 (no), Lun 2 Finados (no), Mar 3 (1º), Mié 4 (2º), Jue 5 (3º), Vie 6 (4º), Sáb 7 (5º)
    expect(computeFifthBusinessDayClt(2026, 11)).toBe("2026-11-07");
  });

  it("asigna fechas anteriores al 5º día útil al ciclo salarial del mes previo", () => {
    const beforePayday = resolveActiveCycleForDate("2026-12-04");
    expect(beforePayday.cycleId).toBe("2026-11");

    const onPayday = resolveActiveCycleForDate("2026-12-05");
    expect(onPayday.cycleId).toBe("2026-12");
    expect(onPayday.dayIndex).toBe(1);

    const win = getCycleWindowForMonth(2026, 12);
    expect(win.startDate).toBe("2026-12-05");
    expect(win.endDate).toBe("2027-01-06");
    expect(win.totalDays).toBe(33);
  });
});
