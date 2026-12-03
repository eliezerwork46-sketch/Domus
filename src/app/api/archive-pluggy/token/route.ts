import { NextResponse } from "next/server";
import { PluggyClient } from "pluggy-sdk";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: {
    memberRole?: string;
    archiveClientId?: string;
    archiveClientSecret?: string;
    itemId?: string;
  } = {};

  try {
    body = (await request.json()) as typeof body;
  } catch {
    // Sin cuerpo JSON
  }

  const clientId = (
    body.archiveClientId?.trim() ||
    process.env.PLUGGY_ARCHIVE_CLIENT_ID?.trim()
  );
  const clientSecret = (
    body.archiveClientSecret?.trim() ||
    process.env.PLUGGY_ARCHIVE_CLIENT_SECRET?.trim()
  );

  if (!clientId || !clientSecret) {
    return NextResponse.json(
      {
        error:
          "Ingresa el Client ID y Client Secret de tu segunda cuenta de Pluggy (Archivo) o configúralos como PLUGGY_ARCHIVE_CLIENT_ID / PLUGGY_ARCHIVE_CLIENT_SECRET.",
      },
      { status: 400 }
    );
  }

  const role = body.memberRole === "loli" ? "loli" : "tony";
  const clientUserId = `domus-archive-${role}`;

  try {
    const pluggy = new PluggyClient({ clientId, clientSecret });
    const connectToken = await pluggy.createConnectToken(body.itemId?.trim() || undefined, {
      clientUserId,
    });

    return NextResponse.json({
      accessToken: connectToken.accessToken,
      connectUrl: `https://connect.pluggy.ai/?connect_token=${encodeURIComponent(connectToken.accessToken)}`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "No se pudo autenticar la cuenta Pluggy de Archivo.",
      },
      { status: 502 }
    );
  }
}
