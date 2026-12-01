"use client";

import React, { useState } from "react";
import type { MemberRole } from "../../core/institutions";

export interface ScoreCheckinModalProps {
  open: boolean;
  onClose: () => void;
  cycleId: string;
  defaultRole: MemberRole;
  initialSerasa: number;
  initialSpc: number;
  initialPositivo: number;
  onSaved: () => Promise<void>;
}

export function ScoreCheckinModal({
  open,
  onClose,
  cycleId,
  defaultRole,
  initialSerasa,
  initialSpc,
  initialPositivo,
  onSaved,
}: ScoreCheckinModalProps) {
  const [memberRole, setMemberRole] = useState<MemberRole>(defaultRole);
  const [serasa, setSerasa] = useState(String(initialSerasa));
  const [spc, setSpc] = useState(String(initialSpc));
  const [positivo, setPositivo] = useState(String(initialPositivo));
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/scores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cycleId,
          memberRole,
          serasa: Number(serasa),
          spc: Number(spc),
          positivo: Number(positivo),
        }),
      });
      await onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div
        className="w-full max-w-md rounded-2xl p-6"
        style={{ background: "linear-gradient(165deg, #10141D 0%, #06080C 100%)" }}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="micro-label">CHECK-IN MENSUAL 5º DÍA ÚTIL</div>
            <h3 className="text-base font-semibold text-white mt-0.5">
              Registrar 3 Scores CPF ({cycleId})
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-[#8F96A6] hover:text-white text-xs">
            Cerrar
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(["tony", "loli"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setMemberRole(r)}
                className={`rounded-xl py-2 text-xs font-semibold ${
                  memberRole === r ? "bg-[#34D399]/18 text-[#34D399]" : "bg-[#07090E] text-[#8F96A6]"
                }`}
              >
                {r === "tony" ? "CPF Tony" : "CPF Loli"}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="micro-label block mb-1">Serasa</label>
              <input
                type="number"
                min={0}
                max={1000}
                required
                value={serasa}
                onChange={(e) => setSerasa(e.target.value)}
                className="w-full rounded-xl bg-[#07090E] px-3 py-2 text-sm text-white tabular-nums"
              />
            </div>
            <div>
              <label className="micro-label block mb-1">SPC Brasil</label>
              <input
                type="number"
                min={0}
                max={1000}
                required
                value={spc}
                onChange={(e) => setSpc(e.target.value)}
                className="w-full rounded-xl bg-[#07090E] px-3 py-2 text-sm text-white tabular-nums"
              />
            </div>
            <div>
              <label className="micro-label block mb-1">Positivo</label>
              <input
                type="number"
                min={0}
                max={1000}
                required
                value={positivo}
                onChange={(e) => setPositivo(e.target.value)}
                className="w-full rounded-xl bg-[#07090E] px-3 py-2 text-sm text-white tabular-nums"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-[#34D399] py-2.5 text-xs font-semibold text-[#050608] hover:bg-[#10B981]"
          >
            {saving ? "Actualizando..." : "Guardar Lectura del Ciclo"}
          </button>
        </form>
      </div>
    </div>
  );
}
