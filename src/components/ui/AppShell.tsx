"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import React from "react";
import type { ViewScope } from "../../core/reconciler";
import { Button } from "../primitives";
import { useDomus } from "./DomusContext";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Resumen",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    href: "/credito",
    label: "Movimientos",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
      </svg>
    ),
  },
  {
    href: "/economico",
    label: "Facturas",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="5" width="20" height="14" rx="2" />
        <path d="M2 10h20" />
      </svg>
    ),
  },
  {
    href: "/presupuesto",
    label: "Gastos",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
        <path d="M22 12A10 10 0 0 0 12 2v10z" />
      </svg>
    ),
  },
  {
    href: "/patrimonio",
    label: "Ahorros",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 7 13.5 15.5 8.5 10.5 2 17" />
        <path d="M16 7h6v6" />
      </svg>
    ),
  },
  {
    href: "/archivo",
    label: "Archivo",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="4" width="20" height="5" rx="1" />
        <path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9" />
        <path d="M10 13h4" />
      </svg>
    ),
  },
  {
    href: "/ajustes",
    label: "Bóveda",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ),
  },
];

const SCOPES: { id: ViewScope; label: string }[] = [
  { id: "hogar", label: "Ambos" },
  { id: "tony", label: "Tony" },
  { id: "loli", label: "Loli" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { scope, setScope, discreet, toggleDiscreet, theme, toggleTheme } = useDomus();

  const imagotipoSrc = theme === "dark" ? "/brand/imagotipo-light.svg" : "/brand/imagotipo-dark.svg";
  const isotipoSrc = theme === "dark" ? "/brand/isotipo-light.svg" : "/brand/isotipo-dark.svg";

  return (
    <div
      className="flex min-h-dvh"
      style={{ backgroundColor: "var(--ds-bg)", color: "var(--ds-text-primary)" }}
    >
      {/* Riel lateral en escritorio */}
      <aside
        className="hidden md:flex md:w-16 md:flex-col md:items-center md:justify-between py-4 fixed inset-y-0 left-0 z-40"
        style={{
          backgroundColor: "var(--ds-surface-1)",
          borderRight: "1px solid var(--ds-border)",
        }}
      >
        <div className="flex flex-col items-center gap-6">
          <Link
            href="/"
            className="flex h-10 w-10 items-center justify-center rounded-control"
            title="Domus"
            aria-label="Inicio de Domus"
          >
            <img src={isotipoSrc} alt="Domus" width={24} height={24} />
          </Link>

          <nav className="flex flex-col items-center gap-1" aria-label="Navegación principal">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  aria-current={active ? "page" : undefined}
                  className="flex h-10 w-10 items-center justify-center rounded-control transition-colors"
                  style={{
                    backgroundColor: active ? "var(--ds-surface-2)" : "transparent",
                    color: active ? "var(--ds-text-primary)" : "var(--ds-text-tertiary)",
                  }}
                >
                  {item.icon}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            onClick={toggleTheme}
            title={theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            aria-label={theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
          >
            {theme === "dark" ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            )}
          </Button>

          <Button
            variant="ghost"
            size="sm"
            iconOnly
            onClick={toggleDiscreet}
            title={discreet ? "Mostrar importes" : "Ocultar importes"}
            aria-label={discreet ? "Mostrar importes" : "Ocultar importes"}
            aria-pressed={discreet}
          >
            {discreet ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                <path d="M2 2l20 20" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </Button>
        </div>
      </aside>

      {/* Contenido principal */}
      <div className="flex-1 md:pl-16 pb-20 md:pb-8 min-w-0">
        <header
          className="sticky top-0 z-30"
          style={{
            backgroundColor: "var(--ds-bg)",
            borderBottom: "1px solid var(--ds-border)",
          }}
        >
          <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3">
            <Link href="/" className="inline-flex items-center py-1" aria-label="Domus">
              <img src={imagotipoSrc} alt="Domus" height={20} style={{ height: 20, width: "auto" }} />
            </Link>

            <div className="flex items-center gap-2">
              {/* Selector de titular: Ambos | Tony | Loli */}
              <div
                role="tablist"
                aria-label="Titular"
                className="inline-flex items-center p-1 rounded-control"
                style={{
                  backgroundColor: "var(--ds-surface-1)",
                  border: "1px solid var(--ds-border)",
                }}
              >
                {SCOPES.map((s) => {
                  const active = scope === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setScope(s.id)}
                      className="ds-label px-3 h-7 rounded-inline transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? "var(--ds-surface-3)" : "transparent",
                        color: active ? "var(--ds-text-primary)" : "var(--ds-text-secondary)",
                        border: 0,
                      }}
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>

              {/* Controles de tema y ojo discreto en móvil */}
              <div className="flex md:hidden items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  onClick={toggleTheme}
                  aria-label="Cambiar tema"
                >
                  {theme === "dark" ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v2M12 20v2M2 12h2M20 12h2" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                    </svg>
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  onClick={toggleDiscreet}
                  aria-label="Ocultar importes"
                  aria-pressed={discreet}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </Button>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1120px] px-4 sm:px-6 pt-6">{children}</main>
      </div>

      {/* Barra inferior en móvil */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 px-2 py-2"
        style={{
          backgroundColor: "var(--ds-surface-1)",
          borderTop: "1px solid var(--ds-border)",
        }}
        aria-label="Navegación móvil"
      >
        <div className="grid grid-cols-7 gap-1">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="flex flex-col items-center justify-center py-1 rounded-control"
                style={{
                  color: active ? "var(--ds-accent)" : "var(--ds-text-tertiary)",
                }}
              >
                {item.icon}
                <span className="ds-caption ds-truncate max-w-full" style={{ textTransform: "none", letterSpacing: 0 }}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
