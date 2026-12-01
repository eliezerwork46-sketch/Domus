"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { Badge, Button, Card, CardSection } from "../../../components/primitives";

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const err = new URLSearchParams(window.location.search).get("error");
      if (err === "unauthorized") {
        setErrorMsg("Cuenta no autorizada. Solo están habilitados los correos de Tony y Loli.");
      } else if (err === "auth_failed") {
        setErrorMsg("No se pudo iniciar sesión con Google. Inténtalo de nuevo.");
      }
    } catch {
      // Sin query string
    }
  }, []);

  async function handleGoogleLogin() {
    setLoading(true);
    setErrorMsg(null);
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      router.push("/");
      return;
    }

    try {
      const supabase = createBrowserClient(supabaseUrl, supabaseAnonKey);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/api/auth/callback`,
        },
      });
      if (error) {
        setErrorMsg("No se pudo abrir el acceso de Google.");
        setLoading(false);
      }
    } catch {
      setErrorMsg("Error de conexión con el servidor de acceso.");
      setLoading(false);
    }
  }

  return (
    <div
      className="flex min-h-dvh items-center justify-center p-4"
      style={{ backgroundColor: "var(--ds-bg)", color: "var(--ds-text-primary)" }}
    >
      <Card className="w-full max-w-[400px]">
        <div className="space-y-2 mb-6">
          <img
            src="/brand/imagotipo-light.svg"
            alt="Domus"
            height={24}
            style={{ height: 24, width: "auto" }}
          />
          <p className="ds-body ds-text-secondary">
            Acceso privado a la bóveda familiar de Tony y Loli.
          </p>
        </div>

        <div className="space-y-3">
          <Button
            variant="primary"
            fullWidth
            loading={loading}
            onClick={() => void handleGoogleLogin()}
          >
            {loading ? "Conectando con Google..." : "Continuar con Google"}
          </Button>
        </div>

        {errorMsg && (
          <div className="mt-4">
            <Badge tone="negative" dot>
              {errorMsg}
            </Badge>
          </div>
        )}

        <CardSection className="flex items-center justify-between ds-caption ds-text-tertiary">
          <span>Lista blanca · 2 cuentas</span>
          <span>Open Finance Brasil</span>
        </CardSection>
      </Card>
    </div>
  );
}
