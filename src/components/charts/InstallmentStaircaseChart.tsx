"use client";

import React, { useState } from "react";

export interface StaircaseStepDto {
  monthOffset: number;
  cycleId: string;
  label: string;
  committedReais: number;
  freedDeltaReais: number;
  activeCount: number;
}

export function InstallmentStaircaseChart({ steps }: { steps: StaircaseStepDto[] }) {
  const [hoverIdx, setHoverIdx] = useState<number>(0);

  const width = 820;
  const height = 250;
  const padL = 48;
  const padR = 16;
  const padT = 22;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxVal = Math.max(500, ...steps.map((s) => s.committedReais)) * 1.18;
  const slotW = innerW / Math.max(1, steps.length);
  const inspected = steps[hoverIdx] ?? steps[0];

  return (
    <div className="select-none">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="text-xs text-[#8F96A6]">
          Compromiso mensual de cuotas activas a 12 meses (extinción progresiva)
        </span>
        {inspected && (
          <div className="fey-tooltip flex items-center gap-3 text-xs py-1 px-2.5">
            <span className="text-white font-medium">{inspected.label}</span>
            <span className="sensitive-num text-[#F3D77D]">
              R$ {Math.round(inspected.committedReais).toLocaleString("pt-BR")} ({inspected.activeCount} planes)
            </span>
            {inspected.freedDeltaReais > 0 && (
              <span className="sensitive-num text-[#34D399]">
                Libera +R$ {Math.round(inspected.freedDeltaReais).toLocaleString("pt-BR")}/mes
              </span>
            )}
          </div>
        )}
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
        {[0, 0.5, 1].map((t) => {
          const y = padT + innerH * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="rgba(255,255,255,0.055)" strokeDasharray="3 4" />
              <text x={padL - 8} y={y + 3.5} textAnchor="end" fontSize="10" fill="#596070" className="sensitive-num">
                R$ {Math.round(maxVal * t)}
              </text>
            </g>
          );
        })}

        {steps.map((s, idx) => {
          const barW = Math.min(36, slotW * 0.62);
          const x = padL + idx * slotW + (slotW - barW) / 2;
          const barH = Math.max(3, (s.committedReais / maxVal) * innerH);
          const y = padT + innerH - barH;
          const hasRelief = s.freedDeltaReais > 0;

          return (
            <g
              key={s.cycleId}
              onMouseEnter={() => setHoverIdx(idx)}
              className="cursor-pointer"
              opacity={idx === hoverIdx ? 1 : 0.85}
            >
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx="6"
                fill={hasRelief ? "#34D399" : "#F3D77D"}
                fillOpacity={hasRelief ? 0.85 : 0.65}
              />
              {hasRelief && (
                <text
                  x={x + barW / 2}
                  y={y - 6}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="#34D399"
                  className="sensitive-num font-semibold"
                >
                  −{Math.round(s.freedDeltaReais)}
                </text>
              )}
              <text
                x={x + barW / 2}
                y={height - 9}
                textAnchor="middle"
                fontSize="10"
                fill={idx === hoverIdx ? "#FFFFFF" : "#8F96A6"}
              >
                {s.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
