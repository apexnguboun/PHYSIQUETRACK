import { promises as fs } from "fs";
import path from "path";

// Images are stored on disk under /data/uploads/<userId>/<photoId>.<ext>
// and the relative path is saved in the DB. Swap this module for S3/R2 in prod.
const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads");

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export type ParsedImage = { buffer: Buffer; mime: string; ext: string };

/** Parse a `data:` URL into a buffer. Returns null if not a supported image. */
export function parseDataUrl(dataUrl: string): ParsedImage | null {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  const mime = match[1];
  const buffer = Buffer.from(match[2], "base64");
  return { buffer, mime, ext: EXT_BY_MIME[mime] ?? "jpg" };
}

/** Persist an image and return the relative path stored in the DB. */
export async function saveImage(
  userId: string,
  photoId: string,
  image: ParsedImage,
): Promise<string> {
  const dir = path.join(UPLOAD_DIR, userId);
  await fs.mkdir(dir, { recursive: true });
  const fileName = `${photoId}.${image.ext}`;
  await fs.writeFile(path.join(dir, fileName), image.buffer);
  return path.posix.join(userId, fileName);
}

export async function readImage(
  relPath: string,
): Promise<{ buffer: Buffer; mime: string } | null> {
  // Guard against path traversal — only allow files inside UPLOAD_DIR.
  const safe = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, "");
  const full = path.join(UPLOAD_DIR, safe);
  if (!full.startsWith(UPLOAD_DIR)) return null;
  try {
    const buffer = await fs.readFile(full);
    const ext = path.extname(full).slice(1).toLowerCase();
    const mime =
      ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
    return { buffer, mime };
  } catch {
    return null;
  }
}

export async function deleteImage(relPath: string): Promise<void> {
  const safe = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, "");
  const full = path.join(UPLOAD_DIR, safe);
  if (!full.startsWith(UPLOAD_DIR)) return;
  try {
    await fs.unlink(full);
  } catch {
    // ignore missing files
  }
}
