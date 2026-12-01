"use client";

import React, { useState } from "react";
import { getInstitutionsForMember, type MemberRole } from "../../core/institutions";
import { Badge, Button, Card, CardHeader } from "../primitives";

export interface HistoricalBankWizardModalProps {
  open: boolean;
  onClose: () => void;
  onImported: () => Promise<void>;
}

export function HistoricalBankWizardModal({
  open,
  onClose,
  onImported,
}: HistoricalBankWizardModalProps) {
  const [memberRole, setMemberRole] = useState<MemberRole>("tony");
  const allowedInsts = getInstitutionsForMember(memberRole);
  const [institutionCode, setInstitutionCode] = useState<string>(allowedInsts[0]?.code ?? "NU");
  const [format, setFormat] = useState<"CSV" | "OFX">("CSV");
  const [rawText, setRawText] = useState(
    "Data;Descrição;Valor\n14/04/2026;ALUGUEL MOTO MENSAL;-800,00\n22/05/2026;RECEBIMENTO CONTA TON;480,00"
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  function handleRoleChange(next: MemberRole) {
    setMemberRole(next);
    const nextList = getInstitutionsForMember(next);
    if (!nextList.some((i) => i.code === institutionCode)) {
      setInstitutionCode(nextList[0]?.code ?? "NU");
    }
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/import-statement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberRole,
          institutionCode,
          format,
          content: rawText,
        }),
      });
      const data = (await res.json()) as { importedCount?: number; skippedDuplicates?: number; error?: string };
      if (res.ok) {
        setStatusMsg(
          `Importados ${data.importedCount ?? 0} movimientos (${data.skippedDuplicates ?? 0} duplicados omitidos).`
        );
        await onImported();
      } else {
        setStatusMsg(data.error ?? "Error al procesar el archivo");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(15, 14, 13, 0.72)" }}
    >
      <Card className="w-full max-w-[520px]" style={{ boxShadow: "var(--ds-overlay-shadow)" }}>
        <CardHeader
          title="Importar extracto OFX / CSV"
          subtitle="Deduplicación automática por huella SHA-256"
          action={
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cerrar
            </Button>
          }
        />

        <form onSubmit={handleImport} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="ds-field">
              <label htmlFor="imp-role" className="ds-field-label">
                Titular
              </label>
              <div className="ds-input-wrap">
                <select
                  id="imp-role"
                  value={memberRole}
                  onChange={(e) => handleRoleChange(e.target.value as MemberRole)}
                  className="ds-input"
                >
                  <option value="tony">Tony</option>
                  <option value="loli">Loli</option>
                </select>
              </div>
            </div>

            <div className="ds-field">
              <label htmlFor="imp-fmt" className="ds-field-label">
                Formato
              </label>
              <div className="ds-input-wrap">
                <select
                  id="imp-fmt"
                  value={format}
                  onChange={(e) => setFormat(e.target.value as "CSV" | "OFX")}
                  className="ds-input"
                >
                  <option value="CSV">CSV brasileño (; / ,)</option>
                  <option value="OFX">OFX bancario</option>
                </select>
              </div>
            </div>
          </div>

          <div className="ds-field">
            <label htmlFor="imp-bank" className="ds-field-label">
              Institución
            </label>
            <div className="ds-input-wrap">
              <select
                id="imp-bank"
                value={institutionCode}
                onChange={(e) => setInstitutionCode(e.target.value)}
                className="ds-input"
              >
                {allowedInsts.map((inst) => (
                  <option key={inst.code} value={inst.code}>
                    {inst.shortName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="ds-field">
            <label htmlFor="imp-raw" className="ds-field-label">
              Contenido del extracto
            </label>
            <textarea
              id="imp-raw"
              rows={4}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              className="w-full rounded-control p-3 ds-body ds-num"
              style={{
                backgroundColor: "var(--ds-surface-2)",
                border: "1px solid var(--ds-border)",
                color: "var(--ds-text-primary)",
              }}
            />
          </div>

          {statusMsg && (
            <Badge tone="positive" dot>
              {statusMsg}
            </Badge>
          )}

          <Button type="submit" variant="primary" fullWidth loading={busy}>
            {busy ? "Importando..." : "Importar extracto"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
