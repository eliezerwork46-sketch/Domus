import { describe, expect, it } from "vitest";
import {
  compressRawPayload,
  decompressRawPayload,
  decryptPluggySecret,
  encryptPluggySecret,
  hashCounterpartyDocument,
  stripPiiForClassifier,
} from "../src/server/crypto/vault-crypto";
import { parseCsvStatement, parseOfxStatement } from "../src/server/importers/ofx-csv-importer";

describe("Criptografía AES-256-GCM, Sanitizador PII e Importador OFX/CSV", () => {
  it("cifra y descifra credenciales Meu Pluggy con AES-256-GCM y rechaza manipulación de AuthTag", () => {
    const secret = "pluggy_live_secret_9918273645";
    const env = encryptPluggySecret(secret);
    expect(decryptPluggySecret(env)).toBe(secret);

    const tampered = { ...env, authTagHex: "00".repeat(16) };
    expect(() => decryptPluggySecret(tampered)).toThrow();
  });

  it("elimina CPFs, CNPJs, emails y teléfonos antes de consultar Gemini Flash", () => {
    const dirty =
      "PIX ENVIADO JOAO SILVA 123.456.789-01 joao@email.com.br +55 92 99123-4567 CONTA 99887766";
    const clean = stripPiiForClassifier(dirty);
    expect(clean).not.toContain("123.456.789-01");
    expect(clean).not.toContain("joao@email.com.br");
    expect(clean).not.toContain("99123-4567");
    expect(clean).not.toContain("99887766");
    expect(clean).toContain("[CPF]");
  });

  it("genera hashes HMAC-SHA256 deterministas y parsea extractos OFX y CSV sin duplicados", () => {
    const h1 = hashCounterpartyDocument("123.456.789-01");
    const h2 = hashCounterpartyDocument("12345678901");
    expect(h1).toBe(h2);

    const sampleOfx = `
      <OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
        <STMTTRN>
          <TRNTYPE>DEBIT
          <DTPOSTED>20260414120000
          <TRNAMT>-1890.00
          <FITID>BEMOL20260414001
          <MEMO>CONTA BEMOL MOBILIARIO
        </STMTTRN>
      </BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>
    `;
    const ofxRows = parseOfxStatement({
      ofxContent: sampleOfx,
      institutionCode: "BEMOL",
      memberRole: "tony",
    });
    expect(ofxRows).toHaveLength(1);
    expect(ofxRows[0]?.amountCents).toBe(-189000n);
    expect(ofxRows[0]?.txDate).toBe("2026-04-14");

    const sampleCsv = "Data;Descrição;Valor\n11/06/2026;RECEBIMENTO CONTA TON STONE;2.150,00";
    const csvRows = parseCsvStatement({
      csvContent: sampleCsv,
      institutionCode: "STONE",
      memberRole: "tony",
    });
    expect(csvRows).toHaveLength(1);
    expect(csvRows[0]?.amountCents).toBe(215000n);

    const compressed = compressRawPayload({ ok: true, count: 42 });
    expect(decompressRawPayload(compressed)).toEqual({ ok: true, count: 42 });
  });
});
