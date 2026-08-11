import { lookupIp } from "@/lib/ip-enrichment/lookup-ip";
import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(request: Request) {
  const expected = process.env.CRON_SECRET;
  const supplied = request.headers
    .get("authorization")
    ?.replace(/^Bearer /, "");
  if (!expected || !supplied) return false;
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  return (
    expectedBuffer.length === suppliedBuffer.length &&
    timingSafeEqual(expectedBuffer, suppliedBuffer)
  );
}

export async function POST(request: Request) {
  if (!authorized(request)) return new NextResponse(null, { status: 404 });
  try {
    const { ip } = (await request.json()) as { ip?: unknown };
    if (typeof ip !== "string" || isIP(ip) === 0)
      return NextResponse.json(
        { error: "Invalid IP address." },
        { status: 400 },
      );
    return NextResponse.json(lookupIp(ip), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("[IP2Location] Passive IP enrichment failed.", error);
    return NextResponse.json({ error: "Lookup failed." }, { status: 500 });
  }
}
