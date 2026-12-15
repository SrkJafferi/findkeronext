import crypto from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { dbExecute, dbQuery } from "@/lib/db";

export interface NotificationInput {
  userId: string;
  type: "inquiry" | "offer" | "lead" | "listing" | "package" | "system";
  title: string;
  message: string;
  link?: string | null;
}

export async function createNotification(input: NotificationInput): Promise<void> {
  try {
    await dbExecute(
      `INSERT INTO notifications (id, user_id, type, title, message, link)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        input.userId,
        input.type,
        input.title.slice(0, 180),
        input.message.slice(0, 500),
        input.link ? input.link.slice(0, 300) : null,
      ]
    );
  } catch (error) {
    console.error("createNotification error:", error);
  }
}

export async function notifyAdmins(input: Omit<NotificationInput, "userId">): Promise<void> {
  try {
    const admins = await dbQuery<(RowDataPacket & { id: string })[]>(
      "SELECT id FROM users WHERE role = 'admin' LIMIT 10"
    );
    for (const admin of admins) {
      await createNotification({ ...input, userId: admin.id });
    }
  } catch (error) {
    console.error("notifyAdmins error:", error);
  }
}
