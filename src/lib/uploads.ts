import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_VIDEO_SIZE = 25 * 1024 * 1024; // 25MB

export function getDataDir(): string {
  return process.env.DATA_DIR
    ? path.resolve(process.env.DATA_DIR)
    : path.join(process.cwd(), "data");
}

export function getUploadsDir(): string {
  return path.join(getDataDir(), "uploads");
}

function detectImageExtension(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { ext: "png", mime: "image/png" };
  }
  // GIF
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) {
    return { ext: "gif", mime: "image/gif" };
  }
  // WEBP (RIFF....WEBP)
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

export async function saveListingImage(file: File): Promise<string> {
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(`Image "${file.name}" exceeds the 5 MB limit.`);
  }
  const buf = Buffer.from(await file.arrayBuffer());
  const detected = detectImageExtension(buf);
  if (!detected) {
    throw new Error(`File "${file.name}" is not a valid JPG, PNG, WebP, or GIF image.`);
  }

  const uploadsDir = path.join(getUploadsDir(), "listings");
  await fs.mkdir(uploadsDir, { recursive: true });
  let output = buf;
  let ext = detected.ext;
  if (detected.ext !== "gif") {
    try {
      output = await sharp(buf)
        .rotate()
        .resize({ width: 1600, withoutEnlargement: true })
        .flatten({ background: "#ffffff" })
        .jpeg({ quality: 82, mozjpeg: true })
        .toBuffer();
      ext = "jpg";
    } catch {
      output = buf;
    }
  }
  const filename = `${crypto.randomUUID()}.${ext}`;
  const fullPath = path.join(uploadsDir, filename);
  await fs.writeFile(fullPath, output);
  return `/api/uploads/listings/${filename}`;
}


export async function removeListingImageByUrl(url: string): Promise<void> {
  const prefix = "/api/uploads/listings/";
  if (!url.startsWith(prefix)) return;
  const filename = path.basename(url.slice(prefix.length));
  if (!/^[a-f0-9-]+\.(jpg|png|webp|gif)$/i.test(filename)) return;
  const fullPath = path.join(getUploadsDir(), "listings", filename);
  await fs.unlink(fullPath).catch(() => undefined);
}

export async function saveListingVideo(file: File): Promise<string> {
  if (file.size > MAX_VIDEO_SIZE) {
    throw new Error(`Video "${file.name}" exceeds the 25 MB limit.`);
  }
  const buf = Buffer.from(await file.arrayBuffer());
  let ext: string | null = null;
  // MP4/MOV ftyp box
  if (buf.length >= 12 && buf.subarray(4, 8).toString("ascii") === "ftyp") {
    ext = "mp4";
  } else if (
    // WebM EBML header
    buf.length >= 4 &&
    buf[0] === 0x1a &&
    buf[1] === 0x45 &&
    buf[2] === 0xdf &&
    buf[3] === 0xa3
  ) {
    ext = "webm";
  }
  if (!ext) {
    throw new Error(`File "${file.name}" is not a valid MP4 or WebM video.`);
  }

  const videosDir = path.join(getUploadsDir(), "videos");
  await fs.mkdir(videosDir, { recursive: true });
  const filename = `${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(videosDir, filename), buf);
  return `/api/uploads/videos/${filename}`;
}

export async function saveStoreLogo(file: File): Promise<string> {
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(`Logo "${file.name}" exceeds the 5 MB limit.`);
  }
  const buf = Buffer.from(await file.arrayBuffer());
  const detected = detectImageExtension(buf);
  if (!detected) {
    throw new Error(`File "${file.name}" is not a valid JPG, PNG, WebP, or GIF image.`);
  }

  const logosDir = path.join(getUploadsDir(), "logos");
  await fs.mkdir(logosDir, { recursive: true });
  const filename = `${crypto.randomUUID()}.${detected.ext}`;
  await fs.writeFile(path.join(logosDir, filename), buf);
  return `/api/uploads/logos/${filename}`;
}

export async function saveReceiptImage(file: File): Promise<string> {
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(`Receipt "${file.name}" exceeds the 5 MB limit.`);
  }
  const buf = Buffer.from(await file.arrayBuffer());
  const detected = detectImageExtension(buf);
  if (!detected) {
    throw new Error(`File "${file.name}" must be a valid JPG, PNG, WebP, or GIF image.`);
  }

  const receiptsDir = path.join(getUploadsDir(), "receipts");
  await fs.mkdir(receiptsDir, { recursive: true });
  const filename = `${crypto.randomUUID()}.${detected.ext}`;
  await fs.writeFile(path.join(receiptsDir, filename), buf);
  return `/api/uploads/receipts/${filename}`;
}
