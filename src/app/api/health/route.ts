import { NextResponse } from "next/server";
import { dbQuery } from "@/lib/db";

export async function GET() {
  try {
    await dbQuery("SELECT 1 AS ok");
    return NextResponse.json({ ok: true, database: "mariadb" });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Database unavailable" },
      { status: 500 }
    );
  }
}
