import { NextResponse, type NextRequest } from "next/server";
import { getInstitutionsForMember, type MemberRole } from "../../../core/institutions";
import { encryptPluggySecret } from "../../../server/crypto/vault-crypto";
import { assertAllowedInstitutionForMember } from "../../../server/connectors/pluggy-client";
import { ensureDatasetLoaded, getRuntimeDataset } from "../../../server/state/runtime-store";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDatasetLoaded();
  const ds = getRuntimeDataset();
  return NextResponse.json({
    connections: ds.connections.map((c) => ({
      ...c,
      checkingBalanceCents: c.checkingBalanceCents.toString(),
    })),
    catalogTony: getInstitutionsForMember("tony"),
    catalogLoli: getInstitutionsForMember("loli"),
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    memberRole?: MemberRole;
    institutionCode?: string;
    clientId?: string;
    clientSecret?: string;
  };

  if (!body.memberRole || !body.institutionCode || !body.clientId || !body.clientSecret) {
    return NextResponse.json({ error: "Credenciales incompletas" }, { status: 400 });
  }

  try {
    assertAllowedInstitutionForMember(body.memberRole, body.institutionCode);
    const envelope = encryptPluggySecret(body.clientSecret);
    return NextResponse.json({
      ok: true,
      memberRole: body.memberRole,
      institutionCode: body.institutionCode,
      encryptedEnvelopeMeta: {
        ivHex: envelope.ivHex,
        authTagHex: envelope.authTagHex,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Entidad no permitida" },
      { status: 400 }
    );
  }
}
