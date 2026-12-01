/**
 * Guardián de Acceso Familiar para Tony y Loli (Lista Blanca Estricta de 2 Cuentas + Soporte WebAuthn Passkeys):
 * Bloquea el 100% de correos externos que no coincidan con ALLOWED_EMAIL_TONY o ALLOWED_EMAIL_LOLI.
 */

import { randomBytes } from "node:crypto";
import type { MemberRole } from "../../core/institutions";

export interface AuthenticatedFamilyMember {
  email: string;
  role: MemberRole;
  displayName: string;
}

export function resolveFamilyRoleByEmail(email: string | null | undefined): AuthenticatedFamilyMember | null {
  if (!email) return null;
  const normalized = email.trim().toLowerCase();
  const allowedTony = (process.env.ALLOWED_EMAIL_TONY ?? "tony@domus.local").trim().toLowerCase();
  const allowedLoli = (process.env.ALLOWED_EMAIL_LOLI ?? "loli@domus.local").trim().toLowerCase();

  if (normalized === allowedTony) {
    return { email: normalized, role: "tony", displayName: "Tony" };
  }
  if (normalized === allowedLoli) {
    return { email: normalized, role: "loli", displayName: "Loli" };
  }
  return null;
}

export function verifyCronSecretHeader(authHeader: string | null): boolean {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected) {
    return process.env.NODE_ENV !== "production";
  }
  return authHeader === `Bearer ${expected}`;
}

export function generateWebAuthnChallenge(): { challengeBase64Url: string; rpId: string; rpName: string } {
  const challengeBase64Url = randomBytes(32)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");

  return {
    challengeBase64Url,
    rpId: process.env.WEBAUTHN_RP_ID ?? "localhost",
    rpName: "Domus — Tony & Loli",
  };
}
