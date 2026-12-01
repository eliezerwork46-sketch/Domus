"use client";

import React from "react";
import type { BankCreditStackedBarDto } from "../../core/snapshot-builder";
import { Badge, CardSection } from "../primitives";

export function BankCreditStackedBars({ bars }: { bars: BankCreditStackedBarDto[] }) {
  if (bars.length === 0) {
    return (
      <p className="ds-body ds-text-secondary">
        Sin instituciones vinculadas en esta vista.
      </p>
    );
  }

  return (
    <div>
      {/* Leyenda estricta con tokens del sistema */}
      <div className="flex flex-wrap items-center gap-4 pb-4 ds-label ds-text-secondary">
        <span className="inline-flex items-center gap-2">
          <span
            className="h-2 w-2 rounded-inline shrink-0"
            style={{ backgroundColor: "var(--ds-negative)" }}
          />
          <span>Este mes</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="h-2 w-2 rounded-inline shrink-0"
            style={{ backgroundColor: "var(--ds-warning)" }}
          />
          <span>Próximos meses</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="h-2 w-2 rounded-inline shrink-0"
            style={{ backgroundColor: "var(--ds-accent)" }}
          />
          <span>Disponible</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="h-2 w-2 rounded-inline shrink-0"
            style={{ backgroundColor: "var(--ds-surface-3)" }}
          />
          <span>Sin crédito</span>
        </span>
      </div>

      {/* Lista separada por divisores de 1px (sin tarjetas anidadas) */}
      <div>
        {bars.map((bar) => {
          const ownerLabel = bar.memberRole === "tony" ? "Tony" : "Loli";

          if (!bar.hasCreditLine) {
            return (
              <CardSection key={bar.productId} className="!mt-3 !pt-3">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="ds-body ds-truncate" style={{ color: "var(--ds-text-secondary)" }}>
                      {bar.institutionShortName}
                    </span>
                    <Badge>{ownerLabel}</Badge>
                  </div>
                  <Badge>Sin crédito</Badge>
                </div>
                <div
                  className="h-2 w-full rounded-inline"
                  style={{ backgroundColor: "var(--ds-surface-3)" }}
                  aria-label={`${bar.institutionShortName}: sin línea de crédito`}
                />
              </CardSection>
            );
          }

          return (
            <CardSection key={bar.productId} className="!mt-3 !pt-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="ds-label ds-truncate" style={{ color: "var(--ds-text-primary)" }}>
                    {bar.institutionShortName}
                  </span>
                  <Badge>{ownerLabel}</Badge>
                  <span className="ds-label ds-text-tertiary ds-truncate hidden sm:inline">
                    {bar.cardName}
                  </span>
                </div>

                <span className="ds-label ds-num ds-text-secondary sensitive-num">
                  Límite {bar.totalLimit.parts.full}
                </span>
              </div>

              {/* Barra horizontal apilada de 3 tramos */}
              <div
                className="flex h-2 w-full overflow-hidden rounded-inline"
                style={{ backgroundColor: "var(--ds-surface-2)" }}
                role="img"
                aria-label={`${bar.institutionShortName}: ${bar.utilizationLabel} utilizado`}
              >
                {bar.thisMonthPct > 0 && (
                  <div
                    style={{
                      width: `${bar.thisMonthPct}%`,
                      backgroundColor: "var(--ds-negative)",
                    }}
                    title={`Este mes: ${bar.thisMonth.parts.full}`}
                  />
                )}
                {bar.futureMonthsPct > 0 && (
                  <div
                    style={{
                      width: `${bar.futureMonthsPct}%`,
                      backgroundColor: "var(--ds-warning)",
                    }}
                    title={`Próximos meses: ${bar.futureMonths.parts.full}`}
                  />
                )}
                {bar.availablePct > 0 && (
                  <div
                    style={{
                      width: `${bar.availablePct}%`,
                      backgroundColor: "var(--ds-accent)",
                    }}
                    title={`Disponible: ${bar.available.parts.full}`}
                  />
                )}
              </div>

              {/* Desglose secundario compacto */}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 ds-caption ds-num" style={{ textTransform: "none", letterSpacing: 0 }}>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="sensitive-num" style={{ color: "var(--ds-negative)" }}>
                    Mes {bar.thisMonth.parts.full}
                  </span>
                  <span className="sensitive-num" style={{ color: "var(--ds-warning)" }}>
                    Próx. {bar.futureMonths.parts.full}
                  </span>
                  <span className="sensitive-num ds-text-tertiary">
                    Uso {bar.utilizationLabel}
                  </span>
                </div>
                <span className="sensitive-num ds-text-secondary">
                  Disp. {bar.available.parts.full}
                </span>
              </div>
            </CardSection>
          );
        })}
      </div>
    </div>
  );
}
