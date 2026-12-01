"use client";

import React, { useEffect, useState } from "react";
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

function SavingsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Cargando evolución del ahorro">
      <Card>
        <span className="ds-skeleton mb-2" style={{ width: 160, height: 16 }} />
        <span className="ds-skeleton" style={{ width: 260, height: 44 }} />
        <CardSection className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((k) => (
            <span key={k} className="ds-skeleton" style={{ width: 128, height: 24 }} />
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

export default function CoupleSavingsEvolutionPage() {
  const { snapshot, scope, isLoading } = useDomus();
  const { coupleOverview, wealth, macro } = snapshot;
  const series = coupleOverview.monthlySavingsEvolution;
  const [hoverIdx, setHoverIdx] = useState(Math.max(0, series.length - 1));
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
    return <SavingsSkeleton />;
  }

  const activeSavings =
    scope === "hogar"
      ? coupleOverview.savings.combined
      : scope === "tony"
        ? coupleOverview.savings.tony
        : coupleOverview.savings.loli;

  const positions =
    effectiveMode === "empty"
      ? []
      : wealth.positions.filter((p) => (scope === "hogar" ? true : p.memberRole === scope));

  const width = 820;
  const height = 240;
  const padL = 56;
  const padR = 16;
  const padT = 20;
  const padB = 32;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxMonthly = Math.max(1000, ...series.map((s) => s.combinedSavedReais)) * 1.16;
  const slotW = innerW / Math.max(1, series.length);
  const inspected = series[hoverIdx] ?? series[series.length - 1];

  return (
    <div className="space-y-6">
      {/* 1. PROTAGONISTA: AHORROS E INVERSIONES TOTALES */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <Badge tone="accent" dot>
            CDI {macro.cdiAnnualLabel} · IPCA {macro.ipca12mLabel}
          </Badge>
          <span className="ds-label ds-text-tertiary ds-num">
            Cartera {macro.weightedPortfolioCdiEqLabel}
          </span>
        </div>

        <MetricValue
          label="Ahorros e inversiones"
          parts={activeSavings.parts}
          size="display"
          delta={{
            label: macro.realPortfolioReturnLabel,
            direction: "up",
            tone: "positive",
            context: "retorno real ex-IPCA",
          }}
        />

        <CardSection className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricValue label="Ahorro Tony" parts={coupleOverview.savings.tony.parts} size="title" />
          <MetricValue label="Ahorro Loli" parts={coupleOverview.savings.loli.parts} size="title" />
          <MetricValue label="Cuentas activas" parts={coupleOverview.activeChecking.combined.parts} size="title" />
          <MetricValue label="Patrimonio total" parts={coupleOverview.totalMoney.combined.parts} size="title" />
        </CardSection>
      </Card>

      {/* 2. EVOLUCIÓN MENSUAL DEL AHORRO + METAS COMPARTIDAS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-8">
          <CardHeader
            title="Evolución mensual del ahorro"
            subtitle="Aportes mensuales de Tony y Loli (Feb–Dic 2026)"
            action={
              inspected && effectiveMode !== "empty" ? (
                <div className="text-right ds-label ds-num">
                  <div style={{ color: "var(--ds-text-primary)" }}>{inspected.label} 2026</div>
                  <div className="ds-text-secondary sensitive-num">
                    Tony +R$ {Math.round(inspected.tonySavedReais).toLocaleString("pt-BR")} · Loli +R${" "}
                    {Math.round(inspected.loliSavedReais).toLocaleString("pt-BR")}
                  </div>
                </div>
              ) : null
            }
          />

          {effectiveMode === "empty" ? (
            <p className="ds-body ds-text-secondary py-6">
              Aún no hay aportes mensuales registrados.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-4 mb-4 ds-label ds-text-secondary">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2 w-2 rounded-inline" style={{ backgroundColor: "var(--ds-accent)" }} />
                  <span>Aporte Tony</span>
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2 w-2 rounded-inline" style={{ backgroundColor: "var(--ds-positive)" }} />
                  <span>Aporte Loli</span>
                </span>
              </div>

              <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label="Evolución mensual del ahorro">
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
                        {((maxMonthly * t) / 1000).toFixed(1)}k
                      </text>
                    </g>
                  );
                })}

                {series.map((s, idx) => {
                  const barW = Math.min(32, slotW * 0.56);
                  const x = padL + idx * slotW + (slotW - barW) / 2;
                  const tVal = scope === "loli" ? 0 : s.tonySavedReais;
                  const lVal = scope === "tony" ? 0 : s.loliSavedReais;
                  const hTony = (tVal / maxMonthly) * innerH;
                  const hLoli = (lVal / maxMonthly) * innerH;
                  const yTony = padT + innerH - hTony;
                  const yLoli = yTony - hLoli;
                  const active = idx === hoverIdx;

                  return (
                    <g
                      key={s.label}
                      onMouseEnter={() => setHoverIdx(idx)}
                      className="cursor-pointer"
                      opacity={active ? 1 : 0.78}
                    >
                      {hTony > 0 && (
                        <rect x={x} y={yTony} width={barW} height={hTony} rx="4" fill="var(--ds-accent)" />
                      )}
                      {hLoli > 0 && (
                        <rect x={x} y={yLoli} width={barW} height={hLoli} rx="4" fill="var(--ds-positive)" />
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

        <Card className="lg:col-span-4">
          <CardHeader title="Metas y distribución" subtitle="Progreso hacia objetivos familiares" />

          <div>
            {wealth.goals.map((g) => {
              const pct = Math.min(100, Math.round(g.progressBps / 100));
              return (
                <CardSection key={g.id} className="!mt-3 !pt-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="ds-label ds-truncate" style={{ color: "var(--ds-text-primary)" }}>
                      {g.name}
                    </span>
                    <span className="ds-label ds-num ds-text-secondary">{g.progressLabel}</span>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden rounded-inline"
                    style={{ backgroundColor: "var(--ds-surface-2)" }}
                  >
                    <div
                      className="h-full rounded-inline"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: g.isEmergencyFund ? "var(--ds-positive)" : "var(--ds-accent)",
                      }}
                    />
                  </div>
                </CardSection>
              );
            })}
          </div>
        </Card>
      </div>

      {/* 3. PRODUCTOS DE AHORRO E INVERSIÓN (TABLA CON DIVISORES 1PX) */}
      <Card padding="none">
        <CardHeader
          title="Productos de ahorro e inversión"
          subtitle="Posiciones abiertas ordenadas por institución y titular"
        />

        {positions.length === 0 ? (
          <div className="px-6 pb-6 pt-2">
            <p className="ds-body ds-text-secondary">
              No hay productos de ahorro o inversión registrados en esta vista.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <tbody>
                <TableRow header>
                  <TableCell as="th">Producto</TableCell>
                  <TableCell as="th">Titular</TableCell>
                  <TableCell as="th" numeric>
                    Rendimiento
                  </TableCell>
                  <TableCell as="th" numeric>
                    Saldo neto
                  </TableCell>
                </TableRow>
                {positions.map((pos) => (
                  <TableRow key={pos.id}>
                    <TableCell subtitle={`${pos.institutionCode} · ${pos.indexer}`} className="max-w-[280px]">
                      <span className="ds-truncate block" title={pos.name}>
                        {pos.name}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge>{pos.memberRole === "tony" ? "Tony" : "Loli"}</Badge>
                    </TableCell>
                    <TableCell numeric>
                      <Badge tone={pos.underperformingAlert ? "warning" : "positive"}>
                        {pos.cdiEqLabel}
                      </Badge>
                    </TableCell>
                    <TableCell numeric>
                      <span className="sensitive-num">{pos.netAmount.parts.full}</span>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
