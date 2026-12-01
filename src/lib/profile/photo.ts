import { PHOTO_MAX_BYTES, PHOTO_MAX_SIDE, PHOTO_TYPES } from "./rules";

export class PhotoError extends Error {}

/**
 * Checks a chosen file and re-encodes it in the browser: longest side at most 1080px,
 * WebP (JPEG where the browser can't encode WebP). Re-encoding drops EXIF, including
 * GPS location, and keeps uploads small on mobile data.
 */
export async function preparePhoto(
  file: File,
  { maxSide = PHOTO_MAX_SIDE, maxInputBytes = PHOTO_MAX_BYTES }: { maxSide?: number; maxInputBytes?: number } = {},
): Promise<Blob> {
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) {
    throw new PhotoError("Choose a JPEG, PNG or WebP photo.");
  }
  if (file.size > maxInputBytes) {
    throw new PhotoError(`Choose a photo under ${Math.round(maxInputBytes / (1024 * 1024))} MB.`);
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new PhotoError("That file isn't a photo we can read. Choose another.");
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const encode = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85));
  const webp = await encode("image/webp");
  const blob = webp?.type === "image/webp" ? webp : await encode("image/jpeg");
  if (!blob) throw new PhotoError("That photo couldn't be prepared. Choose another.");
  if (blob.size > PHOTO_MAX_BYTES) throw new PhotoError("That photo is too large even after resizing. Choose another.");
  return blob;
}
