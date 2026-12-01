"use client";

import React, { useState } from "react";
import { getInstitutionsForMember, type MemberRole } from "../../core/institutions";
import type { DashboardSnapshot } from "../../core/snapshot-builder";
import { Badge, Button, Card, CardHeader, CardSection, Input } from "../primitives";

export interface PayrollManagerModalProps {
  open: boolean;
  onClose: () => void;
  items: DashboardSnapshot["pulse"]["payrollItems"];
  onChanged: () => Promise<void>;
}

export function PayrollManagerModal({
  open,
  onClose,
  items,
  onChanged,
}: PayrollManagerModalProps) {
  const [editingId, setEditingId] = useState<string>("");
  const [memberRole, setMemberRole] = useState<MemberRole>("tony");
  const allowedBanks = getInstitutionsForMember(memberRole);
  const [institutionCode, setInstitutionCode] = useState<string>(allowedBanks[0]?.code ?? "BB");
  const [label, setLabel] = useState<string>("");
  const [incomeMode, setIncomeMode] = useState<"FIXED_CLT" | "VARIABLE" | "BIWEEKLY">("VARIABLE");
  const [expectedReais, setExpectedReais] = useState<string>("");
  const [creditedReais, setCreditedReais] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  if (!open) return null;

  function loadForEdit(item: DashboardSnapshot["pulse"]["payrollItems"][number]) {
    setEditingId(item.id);
    setMemberRole(item.memberRole);
    setInstitutionCode(item.institutionCode);
    setLabel(item.label);
    setIncomeMode(item.incomeMode);
    setExpectedReais(item.expected.reais.toFixed(2));
    setCreditedReais(item.received.reais.toFixed(2));
    setErrMsg(null);
  }

  function resetNew() {
    setEditingId("");
    setLabel("");
    setExpectedReais("");
    setCreditedReais("");
    setErrMsg(null);
  }

  function handleRoleSwitch(next: MemberRole) {
    setMemberRole(next);
    const allowed = getInstitutionsForMember(next);
    if (!allowed.some((i) => i.code === institutionCode)) {
      setInstitutionCode(allowed[0]?.code ?? "NU");
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrMsg(null);
    try {
      const res = await fetch("/api/payrolls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId || undefined,
          memberRole,
          institutionCode,
          label,
          incomeMode,
          expectedReais,
          creditedThisCycleReais: creditedReais === "" ? expectedReais : creditedReais,
          isActive: true,
        }),
      });
      const out = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrMsg(out.error ?? "No se pudo guardar");
        return;
      }
      resetNew();
      await onChanged();
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    setBusy(true);
    try {
      await fetch(`/api/payrolls?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (editingId === id) resetNew();
      await onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(15, 14, 13, 0.72)" }}
    >
      <Card
        className="w-full max-w-[640px] max-h-[90dvh] overflow-y-auto"
        style={{ boxShadow: "var(--ds-overlay-shadow)" }}
      >
        <CardHeader
          title="Salarios y fuentes de ingreso"
          subtitle="Ajusta sueldos, renta variable o entradas del ciclo"
          action={
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cerrar
            </Button>
          }
        />

        <div>
          {items.length === 0 && (
            <p className="ds-body ds-text-secondary py-3">
              Sin fuentes predefinidas. Añade una fuente abajo cuando lo necesites.
            </p>
          )}
          {items.map((it) => (
            <CardSection key={it.id} className="!mt-2 !pt-2 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="ds-label">{it.label}</span>
                  <Badge>
                    {it.memberRole === "tony" ? "Tony" : "Loli"} · {it.institutionCode}
                  </Badge>
                  <Badge tone={it.isAccredited ? "positive" : "warning"}>
                    {it.isAccredited ? `Acreditado ${it.received.parts.full}` : "Pendiente"}
                  </Badge>
                </div>
                <p className="ds-caption ds-text-tertiary ds-num" style={{ textTransform: "none", letterSpacing: 0 }}>
                  Esperado {it.expected.parts.full}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button variant="ghost" size="sm" onClick={() => loadForEdit(it)}>
                  Editar
                </Button>
                <Button variant="danger" size="sm" onClick={() => void handleDelete(it.id)}>
                  Quitar
                </Button>
              </div>
            </CardSection>
          ))}
        </div>

        <CardSection>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="ds-caption ds-text-tertiary">
                {editingId ? "Editando fuente" : "Nueva fuente de ingreso"}
              </span>
              {editingId && (
                <Button variant="ghost" size="sm" onClick={resetNew}>
                  Crear otra
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="ds-field">
                <label htmlFor="pr-role" className="ds-field-label">
                  Titular
                </label>
                <div className="ds-input-wrap">
                  <select
                    id="pr-role"
                    value={memberRole}
                    onChange={(e) => handleRoleSwitch(e.target.value as MemberRole)}
                    className="ds-input"
                  >
                    <option value="tony">Tony</option>
                    <option value="loli">Loli</option>
                  </select>
                </div>
              </div>

              <div className="ds-field">
                <label htmlFor="pr-bank" className="ds-field-label">
                  Banco
                </label>
                <div className="ds-input-wrap">
                  <select
                    id="pr-bank"
                    value={institutionCode}
                    onChange={(e) => setInstitutionCode(e.target.value)}
                    className="ds-input"
                  >
                    {allowedBanks.map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.shortName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="ds-field">
                <label htmlFor="pr-mode" className="ds-field-label">
                  Modalidad
                </label>
                <div className="ds-input-wrap">
                  <select
                    id="pr-mode"
                    value={incomeMode}
                    onChange={(e) => setIncomeMode(e.target.value as typeof incomeMode)}
                    className="ds-input"
                  >
                    <option value="VARIABLE">Variable</option>
                    <option value="FIXED_CLT">Nómina 5º día útil</option>
                    <option value="BIWEEKLY">Quincenal</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                label="Concepto"
                required
                placeholder="Ej. Sueldo BB Tony"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
              <Input
                label="Esperado"
                prefix="R$"
                numeric
                required
                placeholder="6200,00"
                value={expectedReais}
                onChange={(e) => setExpectedReais(e.target.value)}
              />
              <Input
                label="Acreditado"
                prefix="R$"
                numeric
                placeholder="0 = pendiente"
                value={creditedReais}
                onChange={(e) => setCreditedReais(e.target.value)}
              />
            </div>

            {errMsg && <p className="ds-field-error">{errMsg}</p>}

            <Button type="submit" variant="primary" fullWidth loading={busy}>
              {busy ? "Actualizando..." : editingId ? "Guardar cambio" : "Añadir fuente"}
            </Button>
          </form>
        </CardSection>
      </Card>
    </div>
  );
}
