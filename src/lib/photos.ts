/**
 * Photo validation by magic bytes and size. Never trusts the filename or browser-reported MIME type.
 */
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
export const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedPhotoType = (typeof ALLOWED_PHOTO_TYPES)[number];

export type PhotoValidationResult =
  | { ok: true; contentType: AllowedPhotoType; byteSize: number }
  | { ok: false; error: string };

/** Inspects leading magic bytes to identify JPEG, PNG or WebP. Returns null for everything else. */
export function detectImageType(bytes: Uint8Array): AllowedPhotoType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

export function validatePhotoBytes(bytes: Uint8Array): PhotoValidationResult {
  if (bytes.byteLength === 0) {
    return { ok: false, error: 'This file is empty. Choose a JPEG, PNG or WebP photo.' };
  }
  if (bytes.byteLength > MAX_PHOTO_BYTES) {
    return { ok: false, error: 'Photo is larger than 8 MB. Choose a smaller photo.' };
  }
  const contentType = detectImageType(bytes);
  if (!contentType) {
    return { ok: false, error: 'Only JPEG, PNG or WebP photos are accepted.' };
  }
  return { ok: true, contentType, byteSize: bytes.byteLength };
}
