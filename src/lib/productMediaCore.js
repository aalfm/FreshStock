import crypto from "crypto";
import fs from "fs";
import path from "path";

export const MAX_PRODUCT_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
export const UPLOAD_URL_PREFIX = "/api/uploads/products/";
const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i;
const SAFE_URL_RE = /^(\/api\/uploads\/products\/|\/products\/)[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i;

export function getProductUploadsDir(baseDir = process.cwd()) {
  return path.join(baseDir, "storage", "uploads", "products");
}

/**
 * Memeriksa magic bytes gambar asli (JPEG, PNG, atau WEBP) untuk mencegah file spoofing.
 */
export function detectImageFormatFromBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: ".jpg", mime: "image/jpeg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: ".png", mime: "image/png" };
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: ".webp", mime: "image/webp" };
  }

  return null;
}

export function validateProductImageUrl(rawUrl) {
  if (rawUrl === null || rawUrl === undefined) return { url: null, error: null };
  const trimmed = String(rawUrl).trim();
  if (!trimmed) return { url: null, error: null };
  if (trimmed.includes("..") || !SAFE_URL_RE.test(trimmed)) {
    return { url: null, error: "Path foto produk tidak valid." };
  }
  return { url: trimmed, error: null };
}

export function saveProductImageBuffer(buffer, baseDir = process.cwd()) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw Object.assign(new Error("Berkas foto produk kosong atau tidak valid."), {
      status: 400,
    });
  }
  if (buffer.length > MAX_PRODUCT_IMAGE_BYTES) {
    throw Object.assign(
      new Error("Ukuran foto produk melebihi batas maksimal 2 MB."),
      { status: 400 }
    );
  }

  const detected = detectImageFormatFromBuffer(buffer);
  if (!detected) {
    throw Object.assign(
      new Error("Format foto harus berupa file JPG, JPEG, PNG, atau WEBP yang sah."),
      { status: 400 }
    );
  }

  const dir = getProductUploadsDir(baseDir);
  fs.mkdirSync(dir, { recursive: true });

  const filename = `prod-${Date.now()}-${crypto.randomUUID()}${detected.ext}`;
  const diskPath = path.join(dir, filename);
  fs.writeFileSync(diskPath, buffer);

  return {
    filename,
    mime: detected.mime,
    size: buffer.length,
    url: `${UPLOAD_URL_PREFIX}${filename}`,
  };
}

export function resolveUploadedImageDiskPath(filename, baseDir = process.cwd()) {
  const clean = String(filename || "").trim();
  if (!SAFE_FILENAME_RE.test(clean) || clean.includes("..")) {
    return null;
  }
  const dir = path.resolve(getProductUploadsDir(baseDir));
  const target = path.resolve(dir, clean);
  if (!target.startsWith(`${dir}${path.sep}`)) {
    return null;
  }
  if (!fs.existsSync(target)) {
    return null;
  }
  const ext = path.extname(clean).toLowerCase();
  const mimeMap = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
  };
  return {
    diskPath: target,
    mimeType: mimeMap[ext] || "application/octet-stream",
  };
}

export function deleteUploadedProductImage(imageUrl, baseDir = process.cwd()) {
  if (!imageUrl || typeof imageUrl !== "string") return false;
  const trimmed = imageUrl.trim();
  if (!trimmed.startsWith(UPLOAD_URL_PREFIX)) {
    return false;
  }
  const filename = trimmed.slice(UPLOAD_URL_PREFIX.length);
  const resolved = resolveUploadedImageDiskPath(filename, baseDir);
  if (!resolved) return false;
  try {
    fs.unlinkSync(resolved.diskPath);
    return true;
  } catch {
    return false;
  }
}
