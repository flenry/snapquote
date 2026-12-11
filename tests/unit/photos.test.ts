import { describe, expect, it } from 'vitest';
import { detectImageType, MAX_PHOTO_BYTES, validatePhotoBytes } from '@/lib/photos';

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38]);

describe('detectImageType', () => {
  it('recognises JPEG, PNG and WebP from magic bytes', () => {
    expect(detectImageType(JPEG)).toBe('image/jpeg');
    expect(detectImageType(PNG)).toBe('image/png');
    expect(detectImageType(WEBP)).toBe('image/webp');
  });

  it('refuses GIF, SVG, plain text, RIFF non-WebP and short buffers', () => {
    expect(detectImageType(new TextEncoder().encode('GIF89a'))).toBeNull();
    expect(detectImageType(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(detectImageType(new TextEncoder().encode('RIFF1234WAVEfmt '))).toBeNull();
    expect(detectImageType(new Uint8Array([0xff, 0xd8]))).toBeNull();
    expect(detectImageType(new Uint8Array())).toBeNull();
  });
});

describe('validatePhotoBytes', () => {
  it('accepts valid JPEG, PNG and WebP up to 8 MB', () => {
    expect(validatePhotoBytes(JPEG)).toEqual({ ok: true, contentType: 'image/jpeg', byteSize: JPEG.byteLength });
    expect(validatePhotoBytes(PNG)).toEqual({ ok: true, contentType: 'image/png', byteSize: PNG.byteLength });
    expect(validatePhotoBytes(WEBP)).toEqual({ ok: true, contentType: 'image/webp', byteSize: WEBP.byteLength });
  });

  it('refuses empty files, unsupported formats and files over 8 MB with plain reasons', () => {
    const empty = validatePhotoBytes(new Uint8Array());
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.error).toMatch(/empty/i);

    const text = validatePhotoBytes(new TextEncoder().encode('not a photo'));
    expect(text.ok).toBe(false);
    if (!text.ok) expect(text.error).toMatch(/JPEG, PNG or WebP/i);

    const huge = new Uint8Array(MAX_PHOTO_BYTES + 1);
    huge.set(JPEG, 0);
    const over = validatePhotoBytes(huge);
    expect(over.ok).toBe(false);
    if (!over.ok) expect(over.error).toMatch(/8 MB/);
  });
});
