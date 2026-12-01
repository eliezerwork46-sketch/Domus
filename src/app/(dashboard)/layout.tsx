import React from "react";
import { AppShell } from "../../components/ui/AppShell";
import { DomusProvider } from "../../components/ui/DomusContext";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <DomusProvider>
      <AppShell>{children}</AppShell>
    </DomusProvider>
  );
}
