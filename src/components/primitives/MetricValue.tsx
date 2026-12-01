import React from "react";
import clsx from "clsx";
import { centsToParts, type FormattedBrlParts } from "../../core/money";

export type MetricSize = "display" | "title" | "body";
export type MetricTone = "default" | "positive" | "negative";

export interface MetricDelta {
  /** Texto con signo explícito o magnitud (ej. "+3,4%" o "R$ 420,00") */
  label: string;
  direction: "up" | "down" | "flat";
  tone?: "neutral" | "positive" | "negative";
  context?: string;
}

export interface MetricValueProps {
  label?: string;
  /** Importe en centavos BIGINT (preferido para precisión exacta) */
  cents?: bigint;
  /** Partes ya formateadas si vienen del snapshot DTO */
  parts?: FormattedBrlParts;
  /** Cadena libre tabular (ej. porcentajes o conteos) */
  value?: string;
  size?: MetricSize;
  tone?: MetricTone;
  showPlusSign?: boolean;
  delta?: MetricDelta;
  className?: string;
}

function DirectionArrow({ direction }: { direction: "up" | "down" | "flat" }) {
  if (direction === "flat") return null;
  const d = direction === "up" ? "M7 17L17 7M17 7H8M17 7V16" : "M7 7L17 17M17 17H8M17 17V8";
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

export function MetricValue({
  label,
  cents,
  parts,
  value,
  size = "title",
  tone = "default",
  showPlusSign = false,
  delta,
  className,
}: MetricValueProps) {
  const resolvedParts = parts ?? (cents !== undefined ? centsToParts(cents, showPlusSign) : null);

  const deltaPrefix =
    delta && !delta.label.startsWith("+") && !delta.label.startsWith("-") && !delta.label.startsWith("−")
      ? delta.direction === "up"
        ? "+"
        : delta.direction === "down"
          ? "−"
          : ""
      : "";

  return (
    <div
      className={clsx("ds-metric", className)}
      data-size={size}
      data-tone={tone === "default" ? undefined : tone}
    >
      {label && <span className="ds-metric-label">{label}</span>}
      <div className="ds-metric-row">
        <span className="ds-metric-value">
          {resolvedParts ? (
            <>
              {resolvedParts.sign && <span>{resolvedParts.sign} </span>}
              <span className="ds-metric-currency">{resolvedParts.currency}</span>
              <span>{resolvedParts.integerPart}</span>
              <span className="ds-metric-cents">{resolvedParts.centsPart}</span>
            </>
          ) : (
            value
          )}
        </span>

        {delta && (
          <span
            className="ds-delta"
            data-tone={delta.tone && delta.tone !== "neutral" ? delta.tone : undefined}
          >
            <DirectionArrow direction={delta.direction} />
            <span>
              {deltaPrefix}
              {delta.label}
            </span>
            {delta.context && <span className="ds-delta-context">{delta.context}</span>}
          </span>
        )}
      </div>
    </div>
  );
}
