/**
 * Criptografía de Bóveda Separada (Envelope Encryption AES-256-GCM + HMAC-SHA256 + Sanitizador PII):
 * - ENCRYPTION_MASTER_KEY reside solo en variables de entorno de Vercel (nunca en Supabase).
 * - PIX_HMAC_PEPPER hashea CPFs/CNPJs de terceros en O(1) sin guardar documentos completos en texto plano.
 * - stripPiiForClassifier borra CPFs, CNPJs, teléfonos y números de cuenta antes de consultar Gemini Flash.
 */

import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { deflateSync, inflateSync } from "node:zlib";

export interface EncryptedEnvelope {
  ciphertextHex: string;
  ivHex: string;
  authTagHex: string;
}

function resolveHexKey(envValue: string | undefined, fallbackLabel: string): Buffer {
  const hex = envValue?.trim();
  if (hex && /^[0-9a-fA-F]{64}$/.test(hex)) {
    return Buffer.from(hex, "hex");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(`Falta llave hexadecimal de 32 bytes (64 chars) para ${fallbackLabel}`);
  }
  // Clave determinista exclusiva para entorno local / pruebas Vitest
  return createHmac("sha256", "domus-dev-local-key").update(fallbackLabel).digest();
}

export function encryptPluggySecret(plaintext: string, masterKeyHex?: string): EncryptedEnvelope {
  const key = resolveHexKey(masterKeyHex ?? process.env.ENCRYPTION_MASTER_KEY, "ENCRYPTION_MASTER_KEY");
  const iv = randomBytes(12); // Estándar NIST 96 bits para AES-GCM
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertextHex: encrypted.toString("hex"),
    ivHex: iv.toString("hex"),
    authTagHex: authTag.toString("hex"),
  };
}

export function decryptPluggySecret(envelope: EncryptedEnvelope, masterKeyHex?: string): string {
  const key = resolveHexKey(masterKeyHex ?? process.env.ENCRYPTION_MASTER_KEY, "ENCRYPTION_MASTER_KEY");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(envelope.ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(envelope.authTagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertextHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function hashCounterpartyDocument(rawDocumentOrKey: string, pepperHex?: string): string {
  const normalized = rawDocumentOrKey.replace(/\D/g, "").trim() || rawDocumentOrKey.trim().toLowerCase();
  const pepper = resolveHexKey(pepperHex ?? process.env.PIX_HMAC_PEPPER, "PIX_HMAC_PEPPER");
  return createHmac("sha256", pepper).update(normalized).digest("hex");
}

export function maskBrazilianDocument(rawDoc: string): string {
  const digits = rawDoc.replace(/\D/g, "");
  if (digits.length === 11) {
    return `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`;
  }
  if (digits.length === 14) {
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.***/0001-**`;
  }
  return "***";
}

/** Elimina CPFs, CNPJs, claves PIX de email/teléfono y secuencias numéricas de cuentas antes de llamar a IA. */
export function stripPiiForClassifier(rawDescription: string): string {
  return rawDescription
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[CPF]")
    .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, "[CNPJ]")
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[KEY]")
    .replace(/\+?55\s?\(?\d{2}\)?\s?9?\d{4}-?\d{4}/g, "[TEL]")
    .replace(/\b\d{5,}\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function compressRawPayload(payload: unknown): string {
  const json = JSON.stringify(payload);
  return deflateSync(Buffer.from(json, "utf8")).toString("base64");
}

export function decompressRawPayload<T = unknown>(compressedBase64: string): T {
  const buf = inflateSync(Buffer.from(compressedBase64, "base64"));
  return JSON.parse(buf.toString("utf8")) as T;
}
