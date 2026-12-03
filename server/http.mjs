// Utilidades compartidas por las rutas del servidor.
import { Buffer } from 'node:buffer';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export const need = (condition, status, message) => {
  if (!condition) throw new HttpError(status, message);
};

export const clean = (value, limit = 500) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
export const int = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
export const q = (db, sql, ...args) => args.length ? db.prepare(sql).bind(...args) : db.prepare(sql);
export const all = async (query) => (await query.all()).results;
export const uid = () => crypto.randomUUID();
export const DAY = 86400;
export const HOUR = 3600;

/** 'aaaa-mm-dd' (hora de Lima) a segundos: fin del día. */
export function dayToSeconds(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const t = Date.UTC(y, m - 1, d, 23 + 5, 59) / 1000;
  return Number.isFinite(t) && new Date(Date.UTC(y, m - 1, d)).getUTCDate() === d ? Math.floor(t) : null;
}

export function secondsToDay(seconds) {
  return new Date((seconds - 5 * HOUR) * 1000).toISOString().slice(0, 10);
}

const maxPhotoBytes = 256 * 1024;
export const maxPhotoBase64 = 4 * Math.ceil(maxPhotoBytes / 3);

export function decodePhoto(value) {
  need(typeof value === 'string' && value.length > 0, 400, 'La foto adjunta no es válida.');
  need(value.length <= maxPhotoBase64, 413, 'La foto adjunta supera los 256 KB.');
  const jpeg = Buffer.from(value, 'base64');
  need(jpeg.length <= maxPhotoBytes, 413, 'La foto adjunta supera los 256 KB.');
  need(jpeg.length >= 5 && jpeg[0] === 0xff && jpeg[1] === 0xd8 && jpeg[2] === 0xff &&
    jpeg.at(-2) === 0xff && jpeg.at(-1) === 0xd9 && jpeg.toString('base64') === value,
  400, 'La foto adjunta debe ser una imagen JPEG válida.');
  return jpeg;
}

export function jpegResponse(blob) {
  return new Response(Uint8Array.from(blob), { headers: {
    'Content-Type': 'image/jpeg',
    'Cache-Control': 'private, no-store',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Content-Type-Options': 'nosniff',
  } });
}
