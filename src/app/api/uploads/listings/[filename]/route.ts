import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { getUploadsDir } from "@/lib/uploads";

const MIME_BY_EXT: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

export async function GET(req: Request, context: { params: Promise<{ filename: string }> }) {
  const { filename } = await context.params;
  if (!/^[a-f0-9-]+\.(jpg|jpeg|png|webp|gif)$/i.test(filename)) {
    return NextResponse.json({ error: "Invalid image name" }, { status: 400 });
  }

  const dir = path.join(getUploadsDir(), "listings");
  const filePath = path.join(dir, filename);
  const ext = path.extname(filename).slice(1).toLowerCase();
  const originalType = MIME_BY_EXT[ext] || "application/octet-stream";

  try {
    const { searchParams } = new URL(req.url);
    const requestedWidth = Number(searchParams.get("w") ?? 0);
    const width = Math.min(1600, Math.max(120, Math.round(requestedWidth || 0)));

    if (width > 0 && ext !== "gif") {
      const base = filename.slice(0, filename.length - ext.length - 1);
      const cacheName = `${base}-w${width}.jpg`;
      const cachePath = path.join(dir, cacheName);
      try {
        await fs.access(cachePath);
      } catch {
        const source = await fs.readFile(filePath);
        await sharp(source)
          .rotate()
          .resize({ width, withoutEnlargement: true })
          .flatten({ background: "#ffffff" })
          .jpeg({ quality: 78, mozjpeg: true })
          .toFile(cachePath);
      }
      const resized = await fs.readFile(cachePath);
      return new NextResponse(resized, {
        status: 200,
        headers: {
          "Content-Type": "image/jpeg",
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }

    const data = await fs.readFile(filePath);
    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": originalType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Image not found" }, { status: 404 });
  }
}
