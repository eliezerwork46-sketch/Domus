"use client";

import React, { useEffect, useMemo, useState } from "react";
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
} from "../../../components/primitives";
import { DescriptionEditorModal } from "../../../components/ui/DescriptionEditorModal";
import { useDomus } from "../../../components/ui/DomusContext";
import { centsToParts } from "../../../core/money";
import type { ViewScope } from "../../../core/reconciler";

type ScreenMode = "ready" | "loading" | "empty";

const MONTH_NAMES: Record<string, string> = {
  "01": "Enero",
  "02": "Febrero",
  "03": "Marzo",
  "04": "Abril",
  "05": "Mayo",
  "06": "Junio",
  "07": "Julio",
  "08": "Agosto",
  "09": "Septiembre",
  "10": "Octubre",
  "11": "Noviembre",
  "12": "Diciembre",
};

function formatMonthLabel(yyyyMm: string): string {
  const [y, m] = yyyyMm.split("-");
  return `${MONTH_NAMES[m ?? "12"] ?? m} ${y}`;
}

function MovementsSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Cargando movimientos">
      <Card>
        <span className="ds-skeleton mb-2" style={{ width: 140, height: 16 }} />
        <span className="ds-skeleton" style={{ width: 240, height: 44 }} />
        <CardSection className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((k) => (
            <span key={k} className="ds-skeleton" style={{ width: "100%", height: 40 }} />
          ))}
        </CardSection>
      </Card>
      <Card padding="none">
        <div className="p-6 space-y-4">
          {[0, 1, 2, 3, 4].map((k) => (
            <div
              key={k}
              className="flex items-center justify-between gap-4 pt-3"
              style={{ borderTop: "1px solid var(--ds-border)" }}
            >
              <span className="ds-skeleton" style={{ width: 220, height: 16 }} />
              <span className="ds-skeleton" style={{ width: 96, height: 16 }} />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export default function OpenFinanceTransactionsHistoryPage() {
  const { snapshot, scope, setScope, isLoading, refreshSnapshot } = useDomus();
  const { credit, budgets } = snapshot;

  const [instFilter, setInstFilter] = useState<string>("ALL");
  const [productFilter, setProductFilter] = useState<string>("ALL");
  const [monthFilter, setMonthFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [forcedMode, setForcedMode] = useState<ScreenMode | null>(null);

  const [editTx, setEditTx] = useState<{
    txId: string;
    rawText: string;
    descriptionClean: string;
    categorySlug: string;
  } | null>(null);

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

  const groupedProducts = useMemo(() => {
    const filtered = credit.openFinanceProducts.filter((p) =>
      instFilter === "ALL" ? true : p.institutionCode === instFilter
    );
    const map = new Map<string, typeof filtered>();
    for (const p of filtered) {
      const list = map.get(p.institutionShortName) ?? [];
      list.push(p);
      map.set(p.institutionShortName, list);
    }
    return Array.from(map.entries());
  }, [credit.openFinanceProducts, instFilter]);

  const filteredLedger = useMemo(() => {
    if (effectiveMode === "empty") return [];
    const q = searchQuery.trim().toLowerCase();
    return credit.ledger.filter((tx) => {
      if (scope !== "hogar" && tx.memberRole !== scope) return false;
      if (instFilter !== "ALL" && tx.institutionCode !== instFilter) return false;
      if (productFilter === "ONLY_ACCOUNTS" && tx.productKind !== "ACCOUNT") return false;
      if (productFilter === "ONLY_CARDS" && tx.productKind !== "CREDIT_CARD") return false;
      if (
        productFilter !== "ALL" &&
        productFilter !== "ONLY_ACCOUNTS" &&
        productFilter !== "ONLY_CARDS" &&
        tx.productId !== productFilter
      ) {
        return false;
      }
      if (monthFilter !== "ALL" && tx.monthKey !== monthFilter) return false;
      if (
        q &&
        !tx.descriptionClean.toLowerCase().includes(q) &&
        !tx.categoryName.toLowerCase().includes(q) &&
        !tx.institutionShortName.toLowerCase().includes(q) &&
        !tx.productLabel.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [credit.ledger, effectiveMode, instFilter, monthFilter, productFilter, scope, searchQuery]);

  const filteredStats = useMemo(() => {
    let inCents = 0n;
    let outCents = 0n;
    for (const tx of filteredLedger) {
      const c = BigInt(tx.amount.cents);
      if (c > 0n) inCents += c;
      else outCents += -c;
    }
    const netCents = inCents - outCents;
    return {
      netCents,
      inParts: centsToParts(inCents, true),
      outParts: centsToParts(-outCents),
      netParts: centsToParts(netCents, true),
    };
  }, [filteredLedger]);

  const hasActiveFilters =
    instFilter !== "ALL" || productFilter !== "ALL" || monthFilter !== "ALL" || Boolean(searchQuery);

  function clearAllFilters() {
    setInstFilter("ALL");
    setProductFilter("ALL");
    setMonthFilter("ALL");
    setSearchQuery("");
  }

  if (effectiveMode === "loading") {
    return <MovementsSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* 1. PROTAGONISTA: BALANCE NETO DEL FILTRO + FILTROS COMBINABLES OPEN FINANCE */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <MetricValue
            label="Flujo neto filtrado"
            parts={filteredStats.netParts}
            size="display"
            tone={filteredStats.netCents > 0n ? "positive" : filteredStats.netCents < 0n ? "negative" : "default"}
            delta={{
              label: `${filteredLedger.length} movs`,
              direction: "flat",
              tone: "neutral",
            }}
          />

          <div className="flex flex-wrap items-center gap-6">
            <MetricValue label="Entradas" parts={filteredStats.inParts} size="title" tone="positive" />
            <MetricValue label="Salidas" parts={filteredStats.outParts} size="title" />
          </div>
        </div>

        <CardSection className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="ds-caption ds-text-tertiary">Titular</span>
              <div
                role="tablist"
                aria-label="Filtrar por titular"
                className="inline-flex items-center p-1 rounded-control"
                style={{
                  backgroundColor: "var(--ds-surface-2)",
                  border: "1px solid var(--ds-border)",
                }}
              >
                {(
                  [
                    { id: "hogar", label: "Ambos" },
                    { id: "tony", label: "Tony" },
                    { id: "loli", label: "Loli" },
                  ] as { id: ViewScope; label: string }[]
                ).map((t) => {
                  const active = scope === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setScope(t.id)}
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
            </div>

            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearAllFilters}>
                Limpiar filtros
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="ds-field">
              <label htmlFor="f-inst" className="ds-field-label">
                Institución
              </label>
              <div className="ds-input-wrap">
                <select
                  id="f-inst"
                  value={instFilter}
                  onChange={(e) => {
                    setInstFilter(e.target.value);
                    setProductFilter("ALL");
                  }}
                  className="ds-input"
                >
                  <option value="ALL">Todas las instituciones</option>
                  {credit.availableBanks.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.shortName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ds-field">
              <label htmlFor="f-prod" className="ds-field-label">
                Cuenta o tarjeta
              </label>
              <div className="ds-input-wrap">
                <select
                  id="f-prod"
                  value={productFilter}
                  onChange={(e) => setProductFilter(e.target.value)}
                  className="ds-input"
                >
                  <option value="ALL">Todas las cuentas y tarjetas</option>
                  <option value="ONLY_ACCOUNTS">Solo cuentas (PIX / Débito)</option>
                  <option value="ONLY_CARDS">Solo tarjetas de crédito</option>
                  {groupedProducts.map(([instName, prods]) => (
                    <optgroup key={instName} label={instName}>
                      {prods.map((p) => (
                        <option key={p.productId} value={p.productId}>
                          {p.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>

            <div className="ds-field">
              <label htmlFor="f-month" className="ds-field-label">
                Mes / período
              </label>
              <div className="ds-input-wrap">
                <select
                  id="f-month"
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="ds-input"
                >
                  <option value="ALL">Todos los períodos</option>
                  {credit.availableMonths.map((m) => (
                    <option key={m} value={m}>
                      {formatMonthLabel(m)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <Input
              label="Establecimiento"
              placeholder="Ej. Assaí, LATAM, Aluguel..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </CardSection>
      </Card>

      {/* 2. LISTADO CRONOLÓGICO DE MOVIMIENTOS */}
      <Card padding="none">
        <CardHeader
          title="Historial de movimientos"
          subtitle="Haz clic en una descripción para renombrarla y guardarla en memoria"
        />

        {filteredLedger.length === 0 ? (
          <div className="px-6 pb-8 pt-2 space-y-3">
            <p className="ds-body ds-text-secondary">
              No hay movimientos para los filtros seleccionados.
            </p>
            {hasActiveFilters && (
              <Button variant="secondary" size="sm" onClick={clearAllFilters}>
                Restablecer filtros
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <tbody>
                <TableRow header>
                  <TableCell as="th">Fecha</TableCell>
                  <TableCell as="th">Comercio / descripción</TableCell>
                  <TableCell as="th" className="hidden md:table-cell">
                    Producto
                  </TableCell>
                  <TableCell as="th" className="hidden sm:table-cell">
                    Categoría
                  </TableCell>
                  <TableCell as="th" numeric>
                    Importe
                  </TableCell>
                </TableRow>

                {filteredLedger.map((tx) => {
                  const owner = tx.memberRole === "tony" ? "Tony" : "Loli";
                  const isInflow = Number(tx.amount.cents) > 0;
                  const signedAmount = isInflow
                    ? `+ ${tx.amount.parts.full.replace(/^\+\s*/, "")}`
                    : `− ${tx.amount.parts.full.replace(/^[−-]\s*/, "")}`;

                  return (
                    <TableRow key={tx.id} interactive>
                      <TableCell muted>
                        <time className="ds-num whitespace-nowrap" dateTime={tx.txDate}>
                          {tx.txDate}
                        </time>
                      </TableCell>

                      <TableCell className="max-w-[240px] sm:max-w-[340px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <button
                            type="button"
                            onClick={() =>
                              setEditTx({
                                txId: tx.id,
                                rawText: tx.descriptionRaw,
                                descriptionClean: tx.descriptionClean,
                                categorySlug: tx.categorySlug,
                              })
                            }
                            title={`Editar descripción: ${tx.descriptionClean}`}
                            className="ds-truncate text-left cursor-pointer bg-transparent border-0 p-0 font-medium"
                            style={{ color: "var(--ds-text-primary)" }}
                          >
                            {tx.descriptionClean}
                          </button>
                          {tx.installmentBadge && (
                            <Badge tone="warning">Cuota {tx.installmentBadge}</Badge>
                          )}
                        </div>
                        <span className="ds-td-sub">
                          {owner} · {tx.institutionShortName}
                        </span>
                      </TableCell>

                      <TableCell muted className="hidden md:table-cell max-w-[220px]">
                        <span className="ds-truncate block" title={tx.productLabel}>
                          {tx.productLabel}
                        </span>
                      </TableCell>

                      <TableCell muted className="hidden sm:table-cell">
                        <span className="ds-truncate block max-w-[180px]">{tx.categoryName}</span>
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
          </div>
        )}
      </Card>

      {editTx && (
        <DescriptionEditorModal
          open={true}
          onClose={() => setEditTx(null)}
          txId={editTx.txId}
          rawText={editTx.rawText}
          initialDescription={editTx.descriptionClean}
          initialCategorySlug={editTx.categorySlug}
          suggestions={credit.descriptionSuggestions}
          categories={budgets.rows}
          onSaved={refreshSnapshot}
        />
      )}
    </div>
  );
}
