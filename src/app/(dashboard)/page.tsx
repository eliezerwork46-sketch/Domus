"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import { BankCreditStackedBars } from "../../components/charts/BankCreditStackedBars";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardSection,
  Input,
  MetricValue,
  Table,
  TableCell,
  TableRow,
} from "../../components/primitives";
import { useDomus } from "../../components/ui/DomusContext";
import { ManualTransactionModal } from "../../components/ui/ManualTransactionModal";
import { PayrollManagerModal } from "../../components/ui/PayrollManagerModal";

type ScreenMode = "ready" | "loading" | "empty";

function MainScreenSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Cargando resumen financiero">
      <Card>
        <div className="flex items-center justify-between gap-4 mb-4">
          <span className="ds-skeleton" style={{ width: 160, height: 20 }} />
          <div className="flex gap-2">
            <span className="ds-skeleton" style={{ width: 96, height: 32 }} />
            <span className="ds-skeleton" style={{ width: 140, height: 32 }} />
          </div>
        </div>
        <span className="ds-skeleton mb-2" style={{ width: 120, height: 16 }} />
        <span className="ds-skeleton" style={{ width: 260, height: 44 }} />

        <CardSection className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="space-y-2">
              <span className="ds-skeleton" style={{ width: 96, height: 16 }} />
              <span className="ds-skeleton" style={{ width: 128, height: 24 }} />
            </div>
          ))}
        </CardSection>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5" padding="none">
          <div className="p-6 space-y-4">
            <span className="ds-skeleton" style={{ width: 140, height: 20 }} />
            {[0, 1, 2, 3].map((k) => (
              <div key={k} className="flex justify-between gap-4 pt-3" style={{ borderTop: "1px solid var(--ds-border)" }}>
                <span className="ds-skeleton" style={{ width: 160, height: 16 }} />
                <span className="ds-skeleton" style={{ width: 88, height: 16 }} />
              </div>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-7">
          <span className="ds-skeleton mb-4" style={{ width: 200, height: 20 }} />
          <div className="space-y-4">
            {[0, 1, 2, 3].map((k) => (
              <div key={k} className="space-y-2 pt-3" style={{ borderTop: "1px solid var(--ds-border)" }}>
                <div className="flex justify-between">
                  <span className="ds-skeleton" style={{ width: 140, height: 16 }} />
                  <span className="ds-skeleton" style={{ width: 96, height: 16 }} />
                </div>
                <span className="ds-skeleton" style={{ width: "100%", height: 8 }} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function MainScreenEmpty({ onAddMovement }: { onAddMovement: () => void }) {
  return (
    <Card>
      <div className="py-8 max-w-[440px] space-y-4">
        <Badge dot>Sin cuentas conectadas</Badge>
        <h1 className="ds-title">Aún no hay movimientos registrados</h1>
        <p className="ds-body ds-text-secondary">
          Registra tu primer movimiento o vincula una cuenta en Bóveda para ver tu patrimonio,
          saldos activos y estado de tarjetas en un solo lugar.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button variant="primary" onClick={onAddMovement}>
            Registrar movimiento
          </Button>
          <Link href="/ajustes" className="ds-button" data-variant="secondary">
            Ir a Bóveda
          </Link>
        </div>
      </div>
    </Card>
  );
}

export default function MainOverviewDashboardPage() {
  const { snapshot, scope, isLoading, refreshSnapshot } = useDomus();
  const { coupleOverview, pulse, cycle, credit } = snapshot;

  const [payrollModalOpen, setPayrollModalOpen] = useState(false);
  const [manualTxOpen, setManualTxOpen] = useState(false);
  const [merchantQuery, setMerchantQuery] = useState("");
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

  const activeTotalMoney =
    scope === "hogar"
      ? coupleOverview.totalMoney.combined
      : scope === "tony"
        ? coupleOverview.totalMoney.tony
        : coupleOverview.totalMoney.loli;

  const activeChecking =
    scope === "hogar"
      ? coupleOverview.activeChecking.combined
      : scope === "tony"
        ? coupleOverview.activeChecking.tony
        : coupleOverview.activeChecking.loli;

  const activeSavings =
    scope === "hogar"
      ? coupleOverview.savings.combined
      : scope === "tony"
        ? coupleOverview.savings.tony
        : coupleOverview.savings.loli;

  const activeCredit =
    scope === "hogar"
      ? coupleOverview.creditSummary.combined
      : scope === "tony"
        ? coupleOverview.creditSummary.tony
        : coupleOverview.creditSummary.loli;

  const activeAccounts = useMemo(() => {
    const tonyRows = coupleOverview.accountsTony.map((a) => ({ ...a, owner: "Tony" as const }));
    const loliRows = coupleOverview.accountsLoli.map((a) => ({ ...a, owner: "Loli" as const }));
    if (scope === "tony") return tonyRows;
    if (scope === "loli") return loliRows;
    return [...tonyRows, ...loliRows];
  }, [coupleOverview.accountsLoli, coupleOverview.accountsTony, scope]);

  const recentMovements = useMemo(() => {
    const q = merchantQuery.trim().toLowerCase();
    return credit.ledger
      .filter((tx) => (scope === "hogar" ? true : tx.memberRole === scope))
      .filter((tx) => {
        if (!q) return true;
        return (
          tx.descriptionClean.toLowerCase().includes(q) ||
          tx.institutionShortName.toLowerCase().includes(q) ||
          tx.categoryName.toLowerCase().includes(q)
        );
      })
      .slice(0, 6);
  }, [credit.ledger, merchantQuery, scope]);

  if (effectiveMode === "loading") {
    return <MainScreenSkeleton />;
  }

  if (effectiveMode === "empty" || (activeAccounts.length === 0 && recentMovements.length === 0)) {
    return (
      <>
        <MainScreenEmpty onAddMovement={() => setManualTxOpen(true)} />
        <ManualTransactionModal
          open={manualTxOpen}
          onClose={() => setManualTxOpen(false)}
          defaultDate={cycle.startDate}
          suggestions={credit.descriptionSuggestions}
          categories={snapshot.budgets.rows}
          onSaved={refreshSnapshot}
        />
      </>
    );
  }

  const scopeTitle =
    scope === "hogar" ? "Patrimonio total" : scope === "tony" ? "Patrimonio de Tony" : "Patrimonio de Loli";

  return (
    <div className="space-y-6">
      {/* 1. BLOQUE PROTAGONISTA: UN SOLO NÚMERO DISPLAY + MÉTRICAS SECUNDARIAS RETRAÍDAS */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent" dot>
              Ciclo {cycle.dayIndex}/{cycle.totalDays}
            </Badge>
            <span className="ds-label ds-text-tertiary ds-num">
              Próximo cobro {cycle.nextPayDate}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setPayrollModalOpen(true)}>
              Ingresos ({pulse.payrollStatusLabel})
            </Button>
            <Button variant="primary" size="sm" onClick={() => setManualTxOpen(true)}>
              Registrar movimiento
            </Button>
          </div>
        </div>

        {/* ÚNICA métrica protagonista (size="display") en toda la vista */}
        <MetricValue
          label={scopeTitle}
          parts={activeTotalMoney.parts}
          size="display"
          delta={{
            label: pulse.investedNet.parts.full,
            direction: "up",
            tone: "positive",
            context: `ahorrados (${pulse.savingsRateLabel})`,
          }}
        />

        {/* Desglose secundario separado por línea de 1px, menor contraste y peso */}
        <CardSection className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1 min-w-0">
            <MetricValue label="Cuentas activas" parts={activeChecking.parts} size="title" />
            {scope === "hogar" && (
              <p className="ds-caption ds-text-tertiary ds-num ds-truncate" style={{ textTransform: "none", letterSpacing: 0 }}>
                Tony {coupleOverview.activeChecking.tony.parts.full} · Loli {coupleOverview.activeChecking.loli.parts.full}
              </p>
            )}
          </div>

          <div className="space-y-1 min-w-0">
            <MetricValue label="Ahorros" parts={activeSavings.parts} size="title" />
            {scope === "hogar" && (
              <p className="ds-caption ds-text-tertiary ds-num ds-truncate" style={{ textTransform: "none", letterSpacing: 0 }}>
                Tony {coupleOverview.savings.tony.parts.full} · Loli {coupleOverview.savings.loli.parts.full}
              </p>
            )}
          </div>

          <div className="space-y-1 min-w-0">
            <MetricValue label="Factura este mes" parts={activeCredit.thisMonth.parts} size="title" />
            <p className="ds-caption ds-text-tertiary ds-num ds-truncate" style={{ textTransform: "none", letterSpacing: 0 }}>
              Uso {activeCredit.utilizationLabel} de {activeCredit.limit.parts.full}
            </p>
          </div>

          <div className="space-y-1 min-w-0">
            <MetricValue label="Próximos meses" parts={activeCredit.futureMonths.parts} size="title" />
            <p className="ds-caption ds-text-tertiary ds-num ds-truncate" style={{ textTransform: "none", letterSpacing: 0 }}>
              Disponible {activeCredit.available.parts.full}
            </p>
          </div>
        </CardSection>
      </Card>

      {/* 2. CUENTAS ACTIVAS + BARRAS DE ESTADO DE CRÉDITO POR BANCO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-5" padding="none">
          <CardHeader
            title="Cuentas activas"
            subtitle={`${activeAccounts.length} cuentas con saldo disponible`}
          />
          <Table>
            <tbody>
              <TableRow header>
                <TableCell as="th">Cuenta</TableCell>
                <TableCell as="th" numeric>
                  Saldo
                </TableCell>
              </TableRow>
              {activeAccounts.map((acc) => (
                <TableRow key={acc.id}>
                  <TableCell subtitle={`${acc.owner} · ${acc.accountName}`}>
                    <span className="ds-truncate block max-w-[220px]">{acc.shortName}</span>
                  </TableCell>
                  <TableCell numeric>
                    <span className="sensitive-num">{acc.balance.parts.full}</span>
                  </TableCell>
                </TableRow>
              ))}
            </tbody>
          </Table>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader
            title="Estado de crédito por banco"
            subtitle="Factura actual, cuotas futuras y límite disponible"
            action={
              <Link href="/economico" className="ds-button" data-variant="ghost" data-size="sm">
                Proyección 12M
              </Link>
            }
          />
          <BankCreditStackedBars bars={coupleOverview.bankStackedBars} />
        </Card>
      </div>

      {/* 3. MOVIMIENTOS RECIENTES (DATOS REALES, NOMBRES LARGOS Y BÚSQUEDA CON ESTADO VACÍO) */}
      <Card padding="none">
        <CardHeader
          title="Movimientos recientes"
          subtitle="Últimas operaciones sincronizadas"
          action={
            <div className="flex items-center gap-2">
              <Input
                value={merchantQuery}
                onChange={(e) => setMerchantQuery(e.target.value)}
                placeholder="Buscar comercio..."
                aria-label="Buscar comercio"
                containerClassName="w-48 sm:w-56"
              />
              <Link href="/credito" className="ds-button" data-variant="secondary" data-size="sm">
                Ver todo
              </Link>
            </div>
          }
        />

        {recentMovements.length === 0 ? (
          <div className="px-6 pb-6 pt-2 flex flex-wrap items-center justify-between gap-3">
            <p className="ds-body ds-text-secondary">
              Sin movimientos que coincidan con «{merchantQuery}».
            </p>
            <Button variant="ghost" size="sm" onClick={() => setMerchantQuery("")}>
              Limpiar filtro
            </Button>
          </div>
        ) : (
          <Table>
            <tbody>
              <TableRow header>
                <TableCell as="th">Comercio</TableCell>
                <TableCell as="th" className="hidden sm:table-cell">
                  Producto
                </TableCell>
                <TableCell as="th" numeric>
                  Fecha
                </TableCell>
                <TableCell as="th" numeric>
                  Importe
                </TableCell>
              </TableRow>
              {recentMovements.map((tx) => {
                const isInflow = Number(tx.amount.cents) > 0;
                const owner = tx.memberRole === "tony" ? "Tony" : "Loli";
                const signedAmount = isInflow
                  ? `+ ${tx.amount.parts.full.replace(/^\+\s*/, "")}`
                  : `− ${tx.amount.parts.full.replace(/^[−-]\s*/, "")}`;

                return (
                  <TableRow key={tx.id} interactive>
                    <TableCell
                      subtitle={`${owner} · ${tx.categoryName}`}
                      className="max-w-[200px] sm:max-w-[320px]"
                    >
                      <span className="ds-truncate block" title={tx.descriptionClean}>
                        {tx.descriptionClean}
                      </span>
                    </TableCell>
                    <TableCell muted className="hidden sm:table-cell max-w-[220px]">
                      <span className="ds-truncate block" title={tx.productLabel}>
                        {tx.institutionShortName} · {tx.productKind === "CREDIT_CARD" ? "Tarjeta" : "Cuenta"}
                      </span>
                    </TableCell>
                    <TableCell numeric muted>
                      <time dateTime={tx.txDate}>{tx.txDate.slice(5).replace("-", "/")}</time>
                    </TableCell>
                    <TableCell numeric>
                      <span
                        className="sensitive-num"
                        style={{
                          color: isInflow ? "var(--ds-positive)" : "var(--ds-text-primary)",
                        }}
                      >
                        {signedAmount}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>

      <PayrollManagerModal
        open={payrollModalOpen}
        onClose={() => setPayrollModalOpen(false)}
        items={pulse.payrollItems}
        onChanged={refreshSnapshot}
      />

      <ManualTransactionModal
        open={manualTxOpen}
        onClose={() => setManualTxOpen(false)}
        defaultDate={cycle.startDate}
        suggestions={credit.descriptionSuggestions}
        categories={snapshot.budgets.rows}
        onSaved={refreshSnapshot}
      />
    </div>
  );
}
