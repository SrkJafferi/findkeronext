import type { RowDataPacket } from "mysql2/promise";
import { dbQuery } from "@/lib/db";
import type { AdPlacement } from "@/lib/constants";

export interface ActiveAd {
  id: string;
  title: string;
  description: string | null;
  ctaText: string | null;
  linkUrl: string;
  imageUrl: string | null;
  placement: AdPlacement;
}

export async function getActiveAd(placement: AdPlacement): Promise<ActiveAd | null> {
  try {
    const rows = await dbQuery<
      (RowDataPacket & {
        id: string;
        title: string;
        description: string | null;
        cta_text: string | null;
        link_url: string;
        image_url: string | null;
        placement: AdPlacement;
      })[]
    >(
      `SELECT id, title, description, cta_text, link_url, image_url, placement
       FROM advertisements
       WHERE placement = ? AND is_active = 1
       ORDER BY created_at DESC
       LIMIT 1`,
      [placement]
    );
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      ctaText: row.cta_text,
      linkUrl: row.link_url,
      imageUrl: row.image_url,
      placement: row.placement,
    };
  } catch {
    return null;
  }
}
