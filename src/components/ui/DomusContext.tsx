"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { createCanonicalDomusDataset } from "../../core/demo-dataset";
import type { ViewScope } from "../../core/reconciler";
import {
  buildDashboardSnapshot,
  type DashboardSnapshot,
  type EconomicPeriod,
} from "../../core/snapshot-builder";

export type ThemeMode = "dark" | "light";

interface DomusContextValue {
  scope: ViewScope;
  setScope: (s: ViewScope) => void;
  economicPeriod: EconomicPeriod;
  setEconomicPeriod: (p: EconomicPeriod) => void;
  discreet: boolean;
  toggleDiscreet: () => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  snapshot: DashboardSnapshot;
  refreshSnapshot: () => Promise<void>;
  isLoading: boolean;
}

const DomusContext = createContext<DomusContextValue | null>(null);

const initialSnapshot = buildDashboardSnapshot(createCanonicalDomusDataset(), "hogar", "ciclo");

export function DomusProvider({ children }: { children: React.ReactNode }) {
  const [scope, setScopeState] = useState<ViewScope>("hogar");
  const [economicPeriod, setEconomicPeriodState] = useState<EconomicPeriod>("ciclo");
  const [discreet, setDiscreet] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [snapshot, setSnapshot] = useState<DashboardSnapshot>(initialSnapshot);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    try {
      const savedDiscreet = window.localStorage.getItem("domus_discreet");
      if (savedDiscreet === "1") setDiscreet(true);
      const savedTheme = window.localStorage.getItem("domus_theme");
      if (savedTheme === "light" || savedTheme === "dark") {
        setTheme(savedTheme);
        document.documentElement.dataset.theme = savedTheme;
      }
    } catch {
      // Ignora restricciones de almacenamiento privado
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const fetchLiveSnapshot = useCallback(async (nextScope: ViewScope, nextPeriod: EconomicPeriod) => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/snapshot?scope=${nextScope}&period=${nextPeriod}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const payload = (await res.json()) as DashboardSnapshot;
        setSnapshot(payload);
      } else {
        setSnapshot(buildDashboardSnapshot(createCanonicalDomusDataset(), nextScope, nextPeriod));
      }
    } catch {
      setSnapshot(buildDashboardSnapshot(createCanonicalDomusDataset(), nextScope, nextPeriod));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const setScope = useCallback(
    (next: ViewScope) => {
      setScopeState(next);
      void fetchLiveSnapshot(next, economicPeriod);
    },
    [economicPeriod, fetchLiveSnapshot]
  );

  const setEconomicPeriod = useCallback(
    (next: EconomicPeriod) => {
      setEconomicPeriodState(next);
      void fetchLiveSnapshot(scope, next);
    },
    [scope, fetchLiveSnapshot]
  );

  const toggleDiscreet = useCallback(() => {
    setDiscreet((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("domus_discreet", next ? "1" : "0");
      } catch {
        // Sin persistencia local
      }
      return next;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem("domus_theme", next);
      } catch {
        // Sin persistencia local
      }
      return next;
    });
  }, []);

  const refreshSnapshot = useCallback(async () => {
    await fetchLiveSnapshot(scope, economicPeriod);
  }, [scope, economicPeriod, fetchLiveSnapshot]);

  useEffect(() => {
    void fetchLiveSnapshot("hogar", "ciclo");
  }, [fetchLiveSnapshot]);

  return (
    <DomusContext.Provider
      value={{
        scope,
        setScope,
        economicPeriod,
        setEconomicPeriod,
        discreet,
        toggleDiscreet,
        theme,
        toggleTheme,
        snapshot,
        refreshSnapshot,
        isLoading,
      }}
    >
      <div className={discreet ? "discreet-active" : undefined} data-discreet={discreet ? "true" : undefined}>
        {children}
      </div>
    </DomusContext.Provider>
  );
}

export function useDomus(): DomusContextValue {
  const ctx = useContext(DomusContext);
  if (!ctx) {
    throw new Error("useDomus debe utilizarse dentro de DomusProvider");
  }
  return ctx;
}
