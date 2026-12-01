"use client";

import React, { useEffect, useState } from "react";
import { HomeBankPieChart } from "../../../components/charts/HomeBankPieChart";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardSection,
  MetricValue,
} from "../../../components/primitives";
import { BudgetLimitsModal } from "../../../components/ui/BudgetLimitsModal";
import { useDomus } from "../../../components/ui/DomusContext";
import { centsToParts } from "../../../core/money";

type PieMode = "exp_desc" | "exp_cat" | "inc_desc";
type ScreenMode = "ready" | "loading" | "empty";

function BudgetsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Cargando presupuestos y gastos">
      <Card>
        <span className="ds-skeleton mb-2" style={{ width: 140, height: 16 }} />
        <span className="ds-skeleton" style={{ width: 220, height: 44 }} />
        <CardSection className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((k) => (
            <span key={k} className="ds-skeleton" style={{ width: 140, height: 24 }} />
          ))}
        </CardSection>
      </Card>
      <Card>
        <span className="ds-skeleton mb-4" style={{ width: 200, height: 20 }} />
        <span className="ds-skeleton" style={{ width: "100%", height: 208 }} />
      </Card>
    </div>
  );
}

export default function CoupleExpensesAndBudgetsPage() {
  const { snapshot, isLoading, refreshSnapshot } = useDomus();
  const { budgets } = snapshot;

  const [limitsModalOpen, setLimitsModalOpen] = useState(false);
  const [pieMode, setPieMode] = useState<PieMode>("exp_desc");
  const [forcedMode, setForcedMode] = useState<ScreenMode | null>(null);

  useEffect(() => {
    try {
      const param = new URLSearchParams(window.location.search).get("state");
      if (param === "loading" || param === "empty" || param === "ready") {
        setForcedMode(param);
      }
    } catch {
      // Ignora entornos sin location.search
    }
  }, []);

  const effectiveMode: ScreenMode = forcedMode ?? (isLoading ? "loading" : "ready");

  if (effectiveMode === "loading") {
    return <BudgetsSkeleton />;
  }

  const activeSlices =
    effectiveMode === "empty"
      ? []
      : pieMode === "exp_desc"
        ? budgets.expensePieByDescription
        : pieMode === "exp_cat"
          ? budgets.expensePieByCategory
          : budgets.incomePieByDescription;

  const budgetRows = effectiveMode === "empty" ? [] : budgets.rows;
  const remainingCents = BigInt(budgets.totalBudgeted.cents) - BigInt(budgets.totalSpent.cents);
  const remainingParts = centsToParts(remainingCents, true);

  return (
    <div className="space-y-6">
      {/* 1. PROTAGONISTA: GASTO TOTAL DEL CICLO + RESUMEN DE PRESUPUESTO */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <Badge tone={budgets.globalUsedBps > 10000 ? "negative" : "accent"} dot>
            Ejecución {budgets.globalUsedLabel}
          </Badge>
          <Button variant="primary" size="sm" onClick={() => setLimitsModalOpen(true)}>
            Gestionar presupuestos
          </Button>
        </div>

        <MetricValue
          label="Total gastado en el ciclo"
          parts={budgets.totalSpent.parts}
          size="display"
          delta={{
            label: remainingParts.full,
            direction: remainingCents >= 0n ? "up" : "down",
            tone: remainingCents >= 0n ? "positive" : "negative",
            context: "margen presupuestado",
          }}
        />

        <CardSection className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <MetricValue label="Presupuesto asignado" parts={budgets.totalBudgeted.parts} size="title" />
          <MetricValue label="Categorías activas" value={String(budgetRows.length)} size="title" />
          <MetricValue label="Ejecución global" value={budgets.globalUsedLabel} size="title" />
        </CardSection>
      </Card>

      {/* 2. DIAGRAMA CIRCULAR ESTILO HOMEBANK */}
      <Card>
        <CardHeader
          title={
            pieMode === "exp_desc"
              ? "Mayores gastos por concepto"
              : pieMode === "exp_cat"
                ? "Distribución por categoría"
                : "Fuentes de ingreso"
          }
          subtitle="Desglose proporcional estilo HomeBank"
          action={
            <div
              role="tablist"
              aria-label="Modo de distribución"
              className="inline-flex items-center p-1 rounded-control"
              style={{
                backgroundColor: "var(--ds-surface-2)",
                border: "1px solid var(--ds-border)",
              }}
            >
              {(
                [
                  { id: "exp_desc", label: "Conceptos" },
                  { id: "exp_cat", label: "Categorías" },
                  { id: "inc_desc", label: "Ingresos" },
                ] as { id: PieMode; label: string }[]
              ).map((t) => {
                const active = pieMode === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPieMode(t.id)}
                    className="ds-label px-3 h-7 rounded-inline transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? "var(--ds-surface-3)" : "transparent",
                      color: active ? "var(--ds-text-primary)" : "var(--ds-text-secondary)",
                      border: 0,
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          }
        />

        <HomeBankPieChart slices={activeSlices} />
      </Card>

      {/* 3. TOPES POR CATEGORÍA (INDIVIDUAL TONY VS LOLI Y CONJUNTO) CON DIVISORES 1PX */}
      <Card>
        <CardHeader
          title="Presupuestos por categoría"
          subtitle="Progreso conjunto y proporción pagada por Tony y Loli"
          action={
            <Button variant="secondary" size="sm" onClick={() => setLimitsModalOpen(true)}>
              Editar topes
            </Button>
          }
        />

        {budgetRows.length === 0 ? (
          <div className="py-6 space-y-3">
            <p className="ds-body ds-text-secondary">
              Aún no hay categorías con tope mensual definido.
            </p>
            <Button variant="primary" size="sm" onClick={() => setLimitsModalOpen(true)}>
              Crear primer presupuesto
            </Button>
          </div>
        ) : (
          <div>
            {budgetRows.map((row) => {
              const fillPct = Math.min(100, Math.round(row.usedBps / 100));
              const barColor =
                row.status === "EXCEDIDO"
                  ? "var(--ds-negative)"
                  : row.status === "ATENCION"
                    ? "var(--ds-warning)"
                    : "var(--ds-accent)";
              const statusTone =
                row.status === "EXCEDIDO"
                  ? "negative"
                  : row.status === "ATENCION"
                    ? "warning"
                    : "positive";

              return (
                <CardSection key={row.slug} className="!mt-4 !pt-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="ds-label ds-truncate" style={{ color: "var(--ds-text-primary)" }}>
                        {row.name}
                      </span>
                      <Badge tone={statusTone}>{row.usedPctLabel}</Badge>
                    </div>

                    <span className="ds-label ds-num sensitive-num">
                      <span style={{ color: "var(--ds-text-primary)" }}>{row.spent.parts.full}</span>
                      <span className="ds-text-tertiary"> / {row.limit.parts.full}</span>
                    </span>
                  </div>

                  {/* Barra de ejecución frente al tope */}
                  <div
                    className="h-2 w-full overflow-hidden rounded-inline"
                    style={{ backgroundColor: "var(--ds-surface-2)" }}
                  >
                    <div
                      className="h-full rounded-inline"
                      style={{ width: `${fillPct}%`, backgroundColor: barColor }}
                    />
                  </div>

                  {/* Desglose individual Tony vs Loli */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 ds-caption ds-num ds-text-secondary sensitive-num"
                    style={{ textTransform: "none", letterSpacing: 0 }}
                  >
                    <span>
                      Tony {row.tonySpent.parts.full} ({row.tonySharePct}%)
                    </span>
                    <span>
                      Loli {row.loliSpent.parts.full} ({row.loliSharePct}%)
                    </span>
                  </div>
                </CardSection>
              );
            })}
          </div>
        )}
      </Card>

      <BudgetLimitsModal
        open={limitsModalOpen}
        onClose={() => setLimitsModalOpen(false)}
        rows={budgets.rows}
        onSaved={refreshSnapshot}
      />
    </div>
  );
}
