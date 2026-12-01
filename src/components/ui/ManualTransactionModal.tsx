"use client";

import React, { useState } from "react";
import { getInstitutionsForMember, type MemberRole } from "../../core/institutions";
import type { FlowKind } from "../../core/reconciler";
import type { BudgetRowDto } from "../../core/snapshot-builder";
import { Button, Card, CardHeader, Input } from "../primitives";

export interface ManualTransactionModalProps {
  open: boolean;
  onClose: () => void;
  defaultDate: string;
  suggestions?: string[];
  categories?: BudgetRowDto[];
  onSaved: () => Promise<void>;
}

export function ManualTransactionModal({
  open,
  onClose,
  defaultDate,
  suggestions = [],
  categories = [],
  onSaved,
}: ManualTransactionModalProps) {
  const [memberRole, setMemberRole] = useState<MemberRole>("tony");
  const allowedBanks = getInstitutionsForMember(memberRole);
  const [institutionCode, setInstitutionCode] = useState<string>(allowedBanks[0]?.code ?? "NU");
  const [flowKind, setFlowKind] = useState<FlowKind>("VARIABLE_EXPENSE");
  const [description, setDescription] = useState("");
  const [amountReais, setAmountReais] = useState("");
  const [categorySlug, setCategorySlug] = useState(categories[0]?.slug ?? "servicios");
  const [txDate, setTxDate] = useState(defaultDate);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  function handleRoleChange(next: MemberRole) {
    setMemberRole(next);
    const list = getInstitutionsForMember(next);
    if (!list.some((i) => i.code === institutionCode)) {
      setInstitutionCode(list[0]?.code ?? "NU");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          txDate,
          memberRole,
          institutionCode,
          flowKind,
          description,
          amountReais,
          categorySlug,
        }),
      });
      setDescription("");
      setAmountReais("");
      await onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(15, 14, 13, 0.72)" }}
    >
      <Card className="w-full max-w-[480px]" style={{ boxShadow: "var(--ds-overlay-shadow)" }}>
        <CardHeader
          title="Registrar movimiento"
          subtitle="Ingreso, gasto o aporte a ahorro"
          action={
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cerrar
            </Button>
          }
        />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="ds-field">
              <label htmlFor="mtx-role" className="ds-field-label">
                Titular
              </label>
              <div className="ds-input-wrap">
                <select
                  id="mtx-role"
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
              <label htmlFor="mtx-bank" className="ds-field-label">
                Banco
              </label>
              <div className="ds-input-wrap">
                <select
                  id="mtx-bank"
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
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="ds-field">
              <label htmlFor="mtx-kind" className="ds-field-label">
                Tipo
              </label>
              <div className="ds-input-wrap">
                <select
                  id="mtx-kind"
                  value={flowKind}
                  onChange={(e) => setFlowKind(e.target.value as FlowKind)}
                  className="ds-input"
                >
                  <option value="INCOME_BASE">Ingreso (+)</option>
                  <option value="INCOME_EXTRA_CLT">Extra CLT (+)</option>
                  <option value="VARIABLE_EXPENSE">Gasto variable (−)</option>
                  <option value="FIXED_EXPENSE">Gasto fijo (−)</option>
                  <option value="INVESTMENT_FLOW">Aporte a ahorro</option>
                </select>
              </div>
            </div>

            <Input
              label="Fecha"
              type="date"
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Input
                label="Descripción"
                list="manual-desc-list"
                required
                placeholder="Ej. Alquiler de moto"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <datalist id="manual-desc-list">
                {suggestions.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <Input
              label="Importe"
              prefix="R$"
              numeric
              required
              placeholder="800,00"
              value={amountReais}
              onChange={(e) => setAmountReais(e.target.value)}
            />
          </div>

          {categories.length > 0 && (
            <div className="ds-field">
              <label htmlFor="mtx-cat" className="ds-field-label">
                Categoría
              </label>
              <div className="ds-input-wrap">
                <select
                  id="mtx-cat"
                  value={categorySlug}
                  onChange={(e) => setCategorySlug(e.target.value)}
                  className="ds-input"
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <Button type="submit" variant="primary" fullWidth loading={saving}>
            {saving ? "Guardando..." : "Guardar movimiento"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
