import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { getCurrentUser } from "@/lib/auth";
import { dbExecute, dbQuery } from "@/lib/db";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to save listings.", requiresAuth: true }, { status: 401 });
    }

    const existing = await dbQuery<RowDataPacket[]>(
      "SELECT listing_id FROM saved_listings WHERE user_id = ? AND listing_id = ? LIMIT 1",
      [user.id, id]
    );

    if (existing.length > 0) {
      await dbExecute("DELETE FROM saved_listings WHERE user_id = ? AND listing_id = ?", [
        user.id,
        id,
      ]);
      return NextResponse.json({ saved: false });
    }

    await dbExecute("INSERT INTO saved_listings (user_id, listing_id) VALUES (?, ?)", [
      user.id,
      id,
    ]);
    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("POST /api/listings/[id]/save error:", error);
    return NextResponse.json({ error: "Could not update saved listing." }, { status: 500 });
  }
}
