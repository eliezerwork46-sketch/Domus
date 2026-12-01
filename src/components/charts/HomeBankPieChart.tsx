"use client";

import React, { useState } from "react";
import type { PieSliceDto } from "../../core/snapshot-builder";

const TOKEN_SLICE_COLORS = [
  "var(--ds-accent)",
  "var(--ds-positive)",
  "var(--ds-warning)",
  "var(--ds-negative)",
  "var(--ds-text-secondary)",
  "var(--ds-text-tertiary)",
  "var(--ds-surface-3)",
  "var(--ds-border-strong)",
];

function polarToCartesian(cx: number, cy: number, r: number, angleRad: number) {
  return {
    x: cx + r * Math.cos(angleRad),
    y: cy + r * Math.sin(angleRad),
  };
}

function buildPieSectorPath(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const sweep = endAngle - startAngle;
  if (sweep >= Math.PI * 1.9999) {
    return `M ${cx - r} ${cy} A ${r} ${r} 0 1 1 ${cx + r} ${cy} A ${r} ${r} 0 1 1 ${cx - r} ${cy} Z`;
  }
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArc = sweep > Math.PI ? 1 : 0;
  return `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

export function HomeBankPieChart({
  slices,
  emptyLabel = "Sin movimientos en este filtro.",
}: {
  slices: PieSliceDto[];
  emptyLabel?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (slices.length === 0) {
    return <p className="ds-body ds-text-secondary py-6">{emptyLabel}</p>;
  }

  const totalBps = Math.max(1, slices.reduce((acc, s) => acc + s.shareBps, 0));
  let angleCursor = -Math.PI / 2;

  const cx = 104;
  const cy = 104;
  const baseRadius = 88;

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
      <div className="md:col-span-5 flex justify-center">
        <svg width="208" height="208" viewBox="0 0 208 208" className="overflow-visible" role="img" aria-label="Distribución circular de importes">
          {slices.map((slice, idx) => {
            const sweep = (slice.shareBps / totalBps) * Math.PI * 2;
            const start = angleCursor;
            const end = angleCursor + sweep;
            angleCursor = end;

            const fillColor = TOKEN_SLICE_COLORS[idx % TOKEN_SLICE_COLORS.length]!;
            const isHovered = hoverIdx === idx;

            return (
              <path
                key={slice.key}
                d={buildPieSectorPath(cx, cy, baseRadius, start, end)}
                fill={fillColor}
                stroke="var(--ds-surface-1)"
                strokeWidth="2"
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                className="cursor-pointer transition-opacity"
                opacity={hoverIdx === null || isHovered ? 1 : 0.48}
              />
            );
          })}
        </svg>
      </div>

      <div className="md:col-span-7">
        {slices.map((s, idx) => {
          const fillColor = TOKEN_SLICE_COLORS[idx % TOKEN_SLICE_COLORS.length]!;
          const isHovered = hoverIdx === idx;
          return (
            <div
              key={s.key}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              className="flex items-center justify-between gap-4 py-2 px-2 rounded-inline transition-colors"
              style={{
                borderTop: idx === 0 ? "none" : "1px solid var(--ds-border)",
                backgroundColor: isHovered ? "var(--ds-surface-2)" : "transparent",
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2 w-2 rounded-inline shrink-0"
                  style={{ backgroundColor: fillColor }}
                />
                <span className="ds-body ds-truncate" title={s.label}>
                  {s.label}
                </span>
              </div>

              <div className="flex items-center gap-4 shrink-0 ds-label ds-num">
                <span className="sensitive-num" style={{ color: "var(--ds-text-primary)" }}>
                  {s.amount.parts.full}
                </span>
                <span className="w-12 text-right ds-text-secondary">
                  {s.sharePctLabel}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
