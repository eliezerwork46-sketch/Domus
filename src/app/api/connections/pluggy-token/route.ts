import { NextResponse } from "next/server";
import { PluggyClient } from "pluggy-sdk";

export async function POST(request: Request) {
  const clientId = (process.env.PLUGGY_CLIENT_ID ?? process.env.CLIENT_ID)?.trim();
  const clientSecret = (process.env.PLUGGY_CLIENT_SECRET ?? process.env.CLIENT_SECRET)?.trim();

  if (!clientId || !clientSecret) {
    return NextResponse.json(
      { error: "Faltan PLUGGY_CLIENT_ID o PLUGGY_CLIENT_SECRET en las variables de entorno." },
      { status: 500 }
    );
  }

  let clientUserId = "domus-tony";
  let itemId: string | undefined;
  try {
    const body = (await request.json()) as {
      memberRole?: string;
      clientUserId?: string;
      itemId?: string;
    };
    if (body.clientUserId?.trim()) {
      clientUserId = body.clientUserId.trim();
    } else if (body.memberRole === "loli") {
      clientUserId = "domus-loli";
    }
    if (body.itemId?.trim()) {
      itemId = body.itemId.trim();
    }
  } catch {
    // Usa titular por defecto
  }

  try {
    const pluggy = new PluggyClient({ clientId, clientSecret });
    const connectToken = await pluggy.createConnectToken(itemId, {
      clientUserId,
    });

    return NextResponse.json({
      accessToken: connectToken.accessToken,
      connectUrl: `https://connect.pluggy.ai/?connect_token=${encodeURIComponent(connectToken.accessToken)}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al generar connect_token en Pluggy." },
      { status: 502 }
    );
  }
}
