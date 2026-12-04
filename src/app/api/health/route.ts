import { NextResponse } from "next/server";
import { checkConnection } from "@/server/modules/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = await checkConnection();
  return NextResponse.json({ db: db ? "ok" : "unreachable" }, { status: db ? 200 : 503 });
}
