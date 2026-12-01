import { NextResponse } from "next/server";
import { generateWebAuthnChallenge } from "../../../../server/auth/family-guard";

export async function GET() {
  return NextResponse.json(generateWebAuthnChallenge());
}
