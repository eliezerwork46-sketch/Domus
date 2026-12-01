/**
 * Motor Determinista de Notificaciones Web Push VAPID (Android OLED WebAPK & PC):
 * Cero ruido diario; únicamente dispara alertas accionables con matemática determinista:
 * 1. Apertura del 5º día útil (Nómina detectada + recordatorio de check-in mensual de los 3 Scores CPF).
 * 2. Presupuesto superando 80% antes de mitad de ciclo o superando 100%.
 * 3. Vencimiento próximo de factura de tarjeta o uso de límite > 30% Cadastro Positivo.
 */

import type { DashboardSnapshot } from "../../core/snapshot-builder";

export interface VapidAlertPayload {
  id: string;
  severity: "INFO" | "WARN" | "CRITICAL";
  title: string;
  body: string;
  url: string;
}

export function evaluateDeterministicPushAlerts(snapshot: DashboardSnapshot): VapidAlertPayload[] {
  const alerts: VapidAlertPayload[] = [];

  // 1. Apertura de ciclo salarial (Días 1..2 del 5º día útil)
  if (snapshot.cycle.dayIndex <= 2) {
    alerts.push({
      id: `cycle-open-${snapshot.cycle.cycleId}`,
      severity: "INFO",
      title: `Ciclo ${snapshot.cycle.cycleId} abierto`,
      body: `Nóminas ${snapshot.pulse.receivedPayrollsCount}/${snapshot.pulse.expectedPayrollsCount} acreditadas. Registra tus 3 Scores CPF del mes.`,
      url: "/credito",
    });
  }

  // 2. Velocidad presupuestaria por encima del ritmo del ciclo
  for (const row of snapshot.budgets.rows) {
    if (row.status === "EXCEDIDO") {
      alerts.push({
        id: `budget-over-${row.slug}-${snapshot.cycle.cycleId}`,
        severity: "CRITICAL",
        title: `Tope superado: ${row.name}`,
        body: `${row.spent.parts.full} de ${row.limit.parts.full} (${row.usedPctLabel}).`,
        url: "/presupuesto",
      });
    } else if (row.status === "ATENCION") {
      alerts.push({
        id: `budget-warn-${row.slug}-${snapshot.cycle.cycleId}`,
        severity: "WARN",
        title: `Ritmo acelerado: ${row.name}`,
        body: `${row.usedPctLabel} consumido en el día ${snapshot.cycle.dayIndex}/${snapshot.cycle.totalDays} del ciclo.`,
        url: "/presupuesto",
      });
    }
  }

  // 3. Umbral Cadastro Positivo (>30% de utilización individual de tarjeta)
  for (const card of snapshot.budgets.cards) {
    if (card.utilizationBps > 3000) {
      alerts.push({
        id: `card-util-${card.institutionCode}-${card.memberRole}`,
        severity: "WARN",
        title: `Uso > 30% en ${card.cardName}`,
        body: `Utilización actual ${card.utilizationLabel}. Pagar anticipado protege tu Score CPF.`,
        url: "/credito",
      });
    }
  }

  return alerts;
}
