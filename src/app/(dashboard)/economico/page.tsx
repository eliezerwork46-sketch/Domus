"use client";

import React, { useEffect, useState } from "react";
import { BankCreditStackedBars } from "../../../components/charts/BankCreditStackedBars";
import {
  Badge,
  Card,
  CardHeader,
  CardSection,
  MetricValue,
  Table,
  TableCell,
  TableRow,
} from "../../../components/primitives";
import { useDomus } from "../../../components/ui/DomusContext";

type ScreenMode = "ready" | "loading" | "empty";

function BillsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Cargando proyección de facturas">
      <Card>
        <span className="ds-skeleton mb-2" style={{ width: 160, height: 16 }} />
        <span className="ds-skeleton" style={{ width: 240, height: 44 }} />
        <CardSection className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2].map((k) => (
            <div key={k} className="space-y-2">
              <span className="ds-skeleton" style={{ width: 112, height: 16 }} />
              <span className="ds-skeleton" style={{ width: 136, height: 24 }} />
            </div>
          ))}
        </CardSection>
      </Card>
      <Card>
        <span className="ds-skeleton mb-4" style={{ width: 220, height: 20 }} />
        <span className="ds-skeleton" style={{ width: "100%", height: 220 }} />
      </Card>
    </div>
  );
}

export default function FutureCardBillsProjectionPage() {
  const { snapshot, scope, isLoading } = useDomus();
  const { coupleOverview, budgets } = snapshot;
  const steps = coupleOverview.futureBills12m;
  const [hoverIdx, setHoverIdx] = useState(0);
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
    return <BillsSkeleton />;
  }

  const activeCredit =
    scope === "hogar"
      ? coupleOverview.creditSummary.combined
      : scope === "tony"
        ? coupleOverview.creditSummary.tony
        : coupleOverview.creditSummary.loli;

  const activePlans = effectiveMode === "empty" ? [] : coupleOverview.activeInstallmentPlans;

  const width = 820;
  const height = 240;
  const padL = 56;
  const padR = 16;
  const padT = 24;
  const padB = 32;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxVal =
    Math.max(
      500,
      ...steps.map((s) =>
        scope === "hogar" ? s.combinedReais : scope === "tony" ? s.tonyReais : s.loliReais
      )
    ) * 1.16;

  const slotW = innerW / Math.max(1, steps.length);
  const inspected = steps[hoverIdx] ?? steps[0];

  return (
    <div className="space-y-6">
      {/* 1. PROTAGONISTA: FACTURA ACTUAL DEL MES + RESUMEN SECUNDARIO */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <Badge tone="warning" dot>
            Facturas y cuotas a 12 meses
          </Badge>
          <span className="ds-label ds-text-tertiary ds-num">
            Uso global {activeCredit.utilizationLabel}
          </span>
        </div>

        <MetricValue
          label="Factura a pagar este mes"
          parts={activeCredit.thisMonth.parts}
          size="display"
          delta={{
            label: budgets.installments.reliefLabel,
            direction: "flat",
            tone: "positive",
          }}
        />

        <CardSection className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1">
            <MetricValue label="Comprometido próximos meses" parts={activeCredit.futureMonths.parts} size="title" />
            {scope === "hogar" && (
              <p className="ds-caption ds-text-tertiary ds-num" style={{ textTransform: "none", letterSpacing: 0 }}>
                Tony {coupleOverview.creditSummary.tony.futureMonths.parts.full} · Loli{" "}
                {coupleOverview.creditSummary.loli.futureMonths.parts.full}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <MetricValue label="Límite aprobado" parts={activeCredit.limit.parts} size="title" />
            <p className="ds-caption ds-text-tertiary ds-num" style={{ textTransform: "none", letterSpacing: 0 }}>
              Total usado {activeCredit.used.parts.full}
            </p>
          </div>

          <div className="space-y-1">
            <MetricValue label="Crédito disponible" parts={activeCredit.available.parts} size="title" />
            <p className="ds-caption ds-text-tertiary ds-num" style={{ textTransform: "none", letterSpacing: 0 }}>
              {activePlans.length} compras en cuotas activas
            </p>
          </div>
        </CardSection>
      </Card>

      {/* 2. PROYECCIÓN MENSUAL DE CUOTAS (12 MESES) */}
      <Card>
        <CardHeader
          title="Proyección mensual de cuotas"
          subtitle="Extinción progresiva de compras parceladas por titular"
          action={
            inspected && effectiveMode !== "empty" ? (
              <div className="text-right ds-label ds-num">
                <div style={{ color: "var(--ds-text-primary)" }}>{inspected.label}</div>
                <div className="ds-text-secondary sensitive-num">
                  Tony R$ {Math.round(inspected.tonyReais).toLocaleString("pt-BR")} · Loli R${" "}
                  {Math.round(inspected.loliReais).toLocaleString("pt-BR")}
                </div>
              </div>
            ) : null
          }
        />

        {effectiveMode === "empty" ? (
          <p className="ds-body ds-text-secondary py-6">
            No hay cuotas comprometidas para los próximos 12 meses.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-4 mb-4 ds-label ds-text-secondary">
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-2 rounded-inline" style={{ backgroundColor: "var(--ds-accent)" }} />
                <span>Cuotas Tony</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-2 w-2 rounded-inline" style={{ backgroundColor: "var(--ds-warning)" }} />
                <span>Cuotas Loli</span>
              </span>
            </div>

            <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label="Proyección de cuotas a 12 meses">
              {[0, 0.5, 1].map((t) => {
                const y = padT + innerH * (1 - t);
                return (
                  <g key={t}>
                    <line
                      x1={padL}
                      x2={width - padR}
                      y1={y}
                      y2={y}
                      stroke="var(--ds-border)"
                      strokeDasharray="3 4"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="11"
                      fill="var(--ds-text-tertiary)"
                      className="ds-num sensitive-num"
                    >
                      R$ {Math.round(maxVal * t)}
                    </text>
                  </g>
                );
              })}

              {steps.map((s, idx) => {
                const barW = Math.min(32, slotW * 0.56);
                const x = padL + idx * slotW + (slotW - barW) / 2;
                const tVal = scope === "loli" ? 0 : s.tonyReais;
                const lVal = scope === "tony" ? 0 : s.loliReais;
                const hTony = (tVal / maxVal) * innerH;
                const hLoli = (lVal / maxVal) * innerH;
                const yTony = padT + innerH - hTony;
                const yLoli = yTony - hLoli;
                const active = idx === hoverIdx;

                return (
                  <g
                    key={s.cycleId}
                    onMouseEnter={() => setHoverIdx(idx)}
                    className="cursor-pointer"
                    opacity={active ? 1 : 0.78}
                  >
                    {hTony > 0 && (
                      <rect x={x} y={yTony} width={barW} height={hTony} rx="4" fill="var(--ds-accent)" />
                    )}
                    {hLoli > 0 && (
                      <rect x={x} y={yLoli} width={barW} height={hLoli} rx="4" fill="var(--ds-warning)" />
                    )}
                    {s.freedDeltaReais > 0 && scope === "hogar" && (
                      <text
                        x={x + barW / 2}
                        y={Math.min(yTony, yLoli) - 6}
                        textAnchor="middle"
                        fontSize="11"
                        fill="var(--ds-positive)"
                        className="ds-num sensitive-num"
                      >
                        −{Math.round(s.freedDeltaReais)}
                      </text>
                    )}
                    <text
                      x={x + barW / 2}
                      y={height - 8}
                      textAnchor="middle"
                      fontSize="11"
                      fill={active ? "var(--ds-text-primary)" : "var(--ds-text-tertiary)"}
                    >
                      {s.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </>
        )}
      </Card>

      {/* 3. COMPRAS EN CUOTAS ACTIVAS (TABLA CON DIVISORES 1PX) */}
      <Card padding="none">
        <CardHeader
          title="Compras en cuotas activas"
          subtitle="Detalle de parcelamentos vigentes y saldo restante"
        />

        {activePlans.length === 0 ? (
          <div className="px-6 pb-6 pt-2">
            <p className="ds-body ds-text-secondary">
              No hay compras parceladas activas en esta vista.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <tbody>
                <TableRow header>
                  <TableCell as="th">Compra</TableCell>
                  <TableCell as="th">Progreso</TableCell>
                  <TableCell as="th" numeric>
                    Cuota mensual
                  </TableCell>
                  <TableCell as="th" numeric>
                    Saldo restante
                  </TableCell>
                </TableRow>
                {activePlans.map((plan) => (
                  <TableRow key={plan.id}>
                    <TableCell
                      subtitle={`${plan.memberRole === "tony" ? "Tony" : "Loli"} · ${plan.institutionShortName}`}
                      className="max-w-[260px]"
                    >
                      <span className="ds-truncate block" title={plan.description}>
                        {plan.description}
                      </span>
                    </TableCell>
                    <TableCell muted>
                      <span className="ds-num">
                        {plan.progressLabel} · restan {plan.remainingMonths} m
                      </span>
                    </TableCell>
                    <TableCell numeric>
                      <span className="sensitive-num">{plan.monthlyAmount.parts.full}</span>
                    </TableCell>
                    <TableCell numeric muted>
                      <span className="sensitive-num">{plan.remainingTotal.parts.full}</span>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Card>

      {/* 4. ESTADO DE LÍMITES POR BANCO */}
      <Card>
        <CardHeader
          title="Límites por banco"
          subtitle="Factura actual, cuotas futuras y disponible"
        />
        <BankCreditStackedBars bars={effectiveMode === "empty" ? [] : coupleOverview.bankStackedBars} />
      </Card>
    </div>
  );
}
