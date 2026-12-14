import sharp from "sharp";
import { randomBytes } from "node:crypto";
import { storageGetSignedUrl, storagePutPrivate } from "../storage";
import { ApiError } from "./rules";

export async function sanitizeImage(dataUrl: unknown): Promise<{ bytes: Buffer; hash: string }> {
  if (typeof dataUrl !== "string" || dataUrl.length > 11_200_000) throw new ApiError(413, "الحد الأقصى للصورة 8 ميغابايت بصيغة JPEG أو PNG");
  const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!m || m[2].length % 4 !== 0) throw new ApiError(400, "أرسل صورة JPEG أو PNG صحيحة بصيغة base64");
  const input = Buffer.from(m[2], "base64");
  if (input.length > 8 * 1024 * 1024) throw new ApiError(413, "الحد الأقصى للصورة 8 ميغابايت");
  const jpeg = input.length > 3 && input[0] === 0xff && input[1] === 0xd8 && input[2] === 0xff;
  const png = input.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if (!(m[1] === "jpeg" ? jpeg : png)) throw new ApiError(400, "محتوى الملف لا يطابق صيغة الصورة");
  try {
    const image = sharp(input, { limitInputPixels: 40_000_000, failOn: "warning" });
    const meta = await image.metadata();
    if (!meta.width || !meta.height || meta.width <= 200 || meta.height <= 200 || (meta.pages ?? 1) > 1) throw new ApiError(422, "يجب أن يزيد عرض الصورة وارتفاعها على 200 بكسل وأن تكون ثابتة");
    // Re-encoding strips EXIF, GPS, XMP and all other source metadata by default.
    const bytes = await image.rotate().resize({ width: 2048, height: 2048, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 86 }).toBuffer();
    const gray = await sharp(bytes).resize(8,8, { fit: "fill" }).grayscale().raw().toBuffer();
    const mean = gray.reduce((s,v) => s + v, 0) / gray.length;
    let bits = 0n;
    for (const v of gray) bits = (bits << 1n) | BigInt(v >= mean ? 1 : 0);
    return { bytes, hash: bits.toString(16).padStart(16,"0") };
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(422, "تعذّر قراءة الصورة بأمان؛ أعد حفظها بصيغة JPEG أو PNG وحاول مجددًا");
  }
}
export async function savePrivateImage(bytes: Buffer) {
  return storagePutPrivate(`athar/${randomBytes(24).toString("hex")}.jpg`, bytes, "image/jpeg");
}
export async function signedImage(key: string): Promise<string> {
  if (!key.startsWith("private/athar/")) throw new ApiError(500, "مفتاح الصورة غير صالح");
  return storageGetSignedUrl(key, 300);
}
