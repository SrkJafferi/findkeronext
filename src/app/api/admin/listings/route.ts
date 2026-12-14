import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute } from "@/lib/db";

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  if (searchParams.get("sample") === "1") {
    await dbExecute("DELETE FROM listings WHERE is_sample = 1");
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported bulk delete action." }, { status: 400 });
}
