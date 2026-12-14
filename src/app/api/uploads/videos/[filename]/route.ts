import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getUploadsDir } from "@/lib/uploads";

export async function GET(
  _req: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  if (!/^[a-f0-9-]+\.(mp4|webm)$/i.test(filename)) {
    return NextResponse.json({ error: "Invalid video name" }, { status: 400 });
  }

  const filePath = path.join(getUploadsDir(), "videos", filename);
  try {
    const data = await fs.readFile(filePath);
    const ext = path.extname(filename).slice(1).toLowerCase();
    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": ext === "webm" ? "video/webm" : "video/mp4",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Video not found" }, { status: 404 });
  }
}
