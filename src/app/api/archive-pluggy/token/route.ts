import { NextResponse } from "next/server";
import { PluggyClient } from "pluggy-sdk";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: {
    memberRole?: string;
    archiveClientId?: string;
    archiveClientSecret?: string;
    itemId?: string;
    oauthRedirectUri?: string;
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

  let oauthRedirectUri: string | undefined;
  if (body.oauthRedirectUri?.trim()) {
    const candidate = body.oauthRedirectUri.trim();
    if (candidate.startsWith("https://") && !candidate.includes("localhost") && !candidate.includes("127.0.0.1")) {
      oauthRedirectUri = candidate;
    }
  }

  try {
    const pluggy = new PluggyClient({ clientId, clientSecret });
    const connectToken = await pluggy.createConnectToken(body.itemId?.trim() || undefined, {
      clientUserId,
      ...(oauthRedirectUri ? { oauthRedirectUri } : {}),
    });

    return NextResponse.json({
      accessToken: connectToken.accessToken,
      connectUrl: `https://connect.pluggy.ai/?connect_token=${encodeURIComponent(connectToken.accessToken)}`,
      oauthRedirectUri: oauthRedirectUri ?? null,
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
