"use client";

import Link from "next/link";
import React, { useEffect, useState } from "react";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  CardSection,
  MetricValue,
  Table,
  TableCell,
  TableRow,
} from "../../../components/primitives";
import { useDomus } from "../../../components/ui/DomusContext";
import { HistoricalBankWizardModal } from "../../../components/ui/HistoricalBankWizardModal";
import { PayrollManagerModal } from "../../../components/ui/PayrollManagerModal";
import { PluggyConnectModal } from "../../../components/ui/PluggyConnectModal";

type ScreenMode = "ready" | "loading" | "empty";

function VaultSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Cargando bóveda y configuración">
      <Card>
        <span className="ds-skeleton mb-2" style={{ width: 160, height: 16 }} />
        <span className="ds-skeleton" style={{ width: 240, height: 44 }} />
        <CardSection className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((k) => (
            <span key={k} className="ds-skeleton" style={{ width: 140, height: 24 }} />
          ))}
        </CardSection>
      </Card>
      <Card padding="none">
        <div className="p-6 space-y-4">
          {[0, 1, 2].map((k) => (
            <div
              key={k}
              className="flex justify-between gap-4 pt-3"
              style={{ borderTop: "1px solid var(--ds-border)" }}
            >
              <span className="ds-skeleton" style={{ width: 200, height: 16 }} />
              <span className="ds-skeleton" style={{ width: 96, height: 16 }} />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export default function VaultIrpfAndSettingsPage() {
  const { snapshot, isLoading, refreshSnapshot } = useDomus();
  const [wizardOpen, setWizardOpen] = useState(false);
  const [payrollOpen, setPayrollOpen] = useState(false);
  const [pluggyOpen, setPluggyOpen] = useState(false);
  const [forcedMode, setForcedMode] = useState<ScreenMode | null>(null);
  const [oauthBanner, setOauthBanner] = useState<{
    tone: "positive" | "negative" | "accent";
    text: string;
  } | null>(null);

  useEffect(() => {
    try {
      const qs = new URLSearchParams(window.location.search);
      const param = qs.get("state");
      if (param === "loading" || param === "empty" || param === "ready") {
        setForcedMode(param);
      }

      const returnedItemId = qs.get("item_id") ?? qs.get("itemId");
      const oauthError = qs.get("error_description") ?? qs.get("error");
      if (oauthError && !returnedItemId) {
        setOauthBanner({
          tone: "negative",
          text: `Pluggy devolvió un error de autorización: ${oauthError}`,
        });
        window.history.replaceState({}, "", "/ajustes");
        return;
      }

      if (returnedItemId) {
        let memberRole = qs.get("memberRole") ?? "tony";
        let institutionCode = qs.get("institutionCode") ?? "NU";
        try {
          const saved = window.localStorage.getItem("domus_pending_pluggy_connect");
          if (saved) {
            const parsed = JSON.parse(saved) as { memberRole?: string; institutionCode?: string };
            if (!qs.get("memberRole") && parsed.memberRole) memberRole = parsed.memberRole;
            if (!qs.get("institutionCode") && parsed.institutionCode) institutionCode = parsed.institutionCode;
          }
          window.localStorage.setItem("domus_last_pluggy_item_id", returnedItemId);
        } catch {
          // Ignora errores de localStorage
        }

        window.history.replaceState({}, "", "/ajustes");
        setOauthBanner({
          tone: "accent",
          text: `Banco autorizado (Item ID: ${returnedItemId}). Descargando saldos y movimientos...`,
        });

        void (async () => {
          const runSync = async () => {
            const res = await fetch("/api/connections/pluggy-sync", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                itemId: returnedItemId,
                memberRole,
                institutionCode,
              }),
            });
            const data = (await res.json()) as {
              accountsSynced?: number;
              transactionsSynced?: number;
              error?: string;
            };
            if (!res.ok) {
              throw new Error(data.error ?? "No se pudo sincronizar el banco.");
            }
            return data;
          };

          try {
            let result;
            try {
              result = await runSync();
            } catch {
              await new Promise((r) => setTimeout(r, 2500));
              result = await runSync();
            }
            setOauthBanner({
              tone: "positive",
              text: `Sincronizadas ${result.accountsSynced ?? 0} cuentas y ${result.transactionsSynced ?? 0} movimientos en Supabase (Item ID: ${returnedItemId}).`,
            });
            await refreshSnapshot();
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Error al sincronizar.";
            setOauthBanner({
              tone: "negative",
              text: `${msg} (Item ID: ${returnedItemId})`,
            });
          }
        })();
      }
    } catch {
      // Ignora entornos sin location.search
    }
  }, [refreshSnapshot]);

  const effectiveMode: ScreenMode = forcedMode ?? (isLoading ? "loading" : "ready");

  if (effectiveMode === "loading") {
    return <VaultSkeleton />;
  }

  const payrollItems = effectiveMode === "empty" ? [] : snapshot.pulse.payrollItems;
  const irpfReports = effectiveMode === "empty" ? [] : snapshot.irpf.reports;

  return (
    <div className="space-y-6">
      {oauthBanner && (
        <Badge tone={oauthBanner.tone} dot>
          {oauthBanner.text}
        </Badge>
      )}
      {/* 1. PROTAGONISTA: INGRESOS ESPERADOS DEL CICLO + ACCIONES DE BÓVEDA */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <Badge tone="accent" dot>
            Bóveda activa · Custodia 3-2-1
          </Badge>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setWizardOpen(true)}>
              Importar OFX / CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setPayrollOpen(true)}>
              Editar salarios
            </Button>
            <Button variant="primary" size="sm" onClick={() => setPluggyOpen(true)}>
              Conectar banco (Open Finance)
            </Button>
          </div>
        </div>

        <MetricValue
          label="Ingresos esperados del ciclo"
          parts={snapshot.pulse.expectedIncomeBase.parts}
          size="display"
          delta={{
            label: snapshot.pulse.incomeBase.parts.full,
            direction: "flat",
            tone: "positive",
            context: `acreditados (${snapshot.pulse.payrollStatusLabel})`,
          }}
        />

        <CardSection className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <MetricValue label="Fuentes activas" value={String(payrollItems.length)} size="title" />
          <MetricValue label="Año fiscal IRPF" value={String(snapshot.irpf.taxYear)} size="title" />
          <MetricValue label="Declarantes" value={String(irpfReports.length)} size="title" />
        </CardSection>
      </Card>

      {/* 2. FUENTES DE INGRESO Y SALARIOS VARIABLES */}
      <Card padding="none">
        <CardHeader
          title="Salarios y fuentes de ingreso"
          subtitle="Configuración dinámica de sueldos y entradas del ciclo"
          action={
            <Button variant="secondary" size="sm" onClick={() => setPayrollOpen(true)}>
              Añadir o editar
            </Button>
          }
        />

        {payrollItems.length === 0 ? (
          <div className="px-6 pb-6 pt-2 space-y-3">
            <p className="ds-body ds-text-secondary">
              No hay fuentes de ingreso configuradas todavía.
            </p>
            <Button variant="primary" size="sm" onClick={() => setPayrollOpen(true)}>
              Añadir primera fuente
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <tbody>
                <TableRow header>
                  <TableCell as="th">Fuente</TableCell>
                  <TableCell as="th">Titular</TableCell>
                  <TableCell as="th">Estado</TableCell>
                  <TableCell as="th" numeric>
                    Importe del ciclo
                  </TableCell>
                </TableRow>
                {payrollItems.map((it) => (
                  <TableRow key={it.id}>
                    <TableCell subtitle={it.institutionCode} className="max-w-[260px]">
                      <span className="ds-truncate block" title={it.label}>
                        {it.label}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge>{it.memberRole === "tony" ? "Tony" : "Loli"}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge tone={it.isAccredited ? "positive" : "warning"}>
                        {it.isAccredited ? "Acreditado" : "Pendiente"}
                      </Badge>
                    </TableCell>
                    <TableCell numeric>
                      <span className="sensitive-num">
                        {it.received.reais > 0 ? it.received.parts.full : it.expected.parts.full}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Card>

      {/* 3. RESPALDOS 3-2-1 E IMPORTACIÓN DE EXTRACTOS */}
      <Card>
        <CardHeader
          title="Respaldos y carga de extractos"
          subtitle="Exportación portable en CSV / SQLite e importación directa de bancos"
        />

        <div className="flex flex-wrap items-center gap-3">
          <a href="/api/backup?format=csv_tx" className="ds-button" data-variant="secondary" data-size="sm">
            CSV Movimientos
          </a>
          <a href="/api/backup?format=csv_irpf" className="ds-button" data-variant="secondary" data-size="sm">
            CSV IRPF 31/12
          </a>
          <a href="/api/backup?format=sqlite_sql" className="ds-button" data-variant="secondary" data-size="sm">
            Volcado SQLite
          </a>
          <Button variant="primary" size="sm" onClick={() => setWizardOpen(true)}>
            Importar OFX / CSV
          </Button>
          <Link href="/archivo" className="ds-button" data-variant="secondary" data-size="sm">
            Archivo Pluggy (bancos antiguos)
          </Link>
        </div>

        <CardSection>
          <p className="ds-label ds-text-secondary">
            Bancos soportados — Tony: Nubank, Banco do Brasil, Santander, Caixa, Inter, Conta Bemol, Stone / TON · Loli: Nubank, Banco do Brasil, Caixa, Inter, Stone / TON.
          </p>
        </CardSection>
      </Card>

      {/* 4. DECLARACIÓN ANUAL IRPF BRASIL (31/12) */}
      <Card padding="none">
        <CardHeader
          title={`Declaración anual IRPF ${snapshot.irpf.taxYear}`}
          subtitle="Bens e Direitos (31/12), rendimientos exentos y deducibles"
          action={<Badge>31/12/2025: R$ 0,00</Badge>}
        />

        {irpfReports.length === 0 ? (
          <div className="px-6 pb-6 pt-2">
            <p className="ds-body ds-text-secondary">
              Sin posiciones registradas para el informe IRPF.
            </p>
          </div>
        ) : (
          <div>
            {irpfReports.map((rep) => (
              <div
                key={rep.memberRole}
                style={{ borderTop: "1px solid var(--ds-border)" }}
              >
                <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                  <Badge tone="accent">
                    Declarante: {rep.memberRole === "tony" ? "Tony" : "Loli"}
                  </Badge>
                  <div className="flex flex-wrap items-center gap-4 ds-label ds-num ds-text-secondary sensitive-num">
                    <span>Exentos {rep.exemptYields.parts.full}</span>
                    <span>Exclusiva {rep.taxableExclusiveYields.parts.full}</span>
                    <span>Salud {rep.deductibleHealth.parts.full}</span>
                    <span>Educación {rep.deductibleEducation.parts.full}</span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <Table>
                    <tbody>
                      <TableRow header>
                        <TableCell as="th">Cód</TableCell>
                        <TableCell as="th" className="hidden sm:table-cell">
                          CNPJ Fonte
                        </TableCell>
                        <TableCell as="th">Discriminación</TableCell>
                        <TableCell as="th" numeric>
                          31/12/2025
                        </TableCell>
                        <TableCell as="th" numeric>
                          31/12/2026
                        </TableCell>
                      </TableRow>
                      {rep.bensEDireitos.map((row, idx) => (
                        <TableRow key={`${row.cnpjFonte}-${idx}`}>
                          <TableCell muted>
                            <span className="ds-num">
                              {row.grupo}.{row.codigo}
                            </span>
                          </TableCell>
                          <TableCell muted className="hidden sm:table-cell">
                            <span className="ds-num">{row.cnpjFonte}</span>
                          </TableCell>
                          <TableCell className="max-w-[300px]">
                            <span className="ds-truncate block" title={row.discriminacaoSugerida}>
                              {row.discriminacaoSugerida}
                            </span>
                          </TableCell>
                          <TableCell numeric muted>
                            <span className="sensitive-num">{row.situacaoAnterior.parts.full}</span>
                          </TableCell>
                          <TableCell numeric>
                            <span className="sensitive-num">{row.situacaoAtual.parts.full}</span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </tbody>
                  </Table>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <HistoricalBankWizardModal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onImported={refreshSnapshot}
      />

      <PayrollManagerModal
        open={payrollOpen}
        onClose={() => setPayrollOpen(false)}
        items={snapshot.pulse.payrollItems}
        onChanged={refreshSnapshot}
      />

      <PluggyConnectModal
        open={pluggyOpen}
        onClose={() => setPluggyOpen(false)}
        onSynced={refreshSnapshot}
      />
    </div>
  );
}
