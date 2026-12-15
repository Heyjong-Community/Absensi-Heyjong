// Semua tanggal di aplikasi ini memakai waktu WIB (UTC+7, tanpa daylight saving).
// Server (Vercel) berjalan di UTC dan browser bisa di timezone mana saja, jadi jangan pakai
// getter lokal (getHours, setHours, toDateString, ...) untuk tanggal event: pakai helper di sini.

export const WIB_TIMEZONE = 'Asia/Jakarta';
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

const MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

/** Representasi "YYYY-MM-DDTHH:mm:ss.sssZ" dari jam dinding WIB (huruf Z-nya diabaikan). */
function wibIso(value: Date | string): string {
  return new Date(new Date(value).getTime() + WIB_OFFSET_MS).toISOString();
}

/**
 * Ubah nilai input `datetime-local` (diisi dalam jam WIB, mis. "2026-12-20T10:00") menjadi Date.
 * Mengembalikan null kalau formatnya tidak valid.
 */
export function parseWibDateTimeLocal(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) return null;
  const withSeconds = value.length === 16 ? `${value}:00` : value;
  const date = new Date(`${withSeconds}+07:00`);
  return isNaN(date.getTime()) ? null : date;
}

/** Date -> "YYYY-MM-DDTHH:mm" dalam WIB, untuk defaultValue input `datetime-local`. */
export function toWibDateTimeLocal(value: Date | string): string {
  return wibIso(value).slice(0, 16);
}

/** Date -> "YYYY-MM-DD" menurut kalender WIB. */
export function wibDateKey(value: Date | string): string {
  return wibIso(value).slice(0, 10);
}

export function isSameWibDay(a: Date | string, b: Date | string): boolean {
  return wibDateKey(a) === wibDateKey(b);
}

/** 00:00 WIB di hari tersebut. */
export function startOfWibDay(value: Date | string = new Date()): Date {
  return new Date(`${wibDateKey(value)}T00:00:00+07:00`);
}

/** 00:00 WIB di tanggal 1 bulan tersebut; `monthOffset` untuk maju/mundur bulan. */
export function startOfWibMonth(value: Date | string = new Date(), monthOffset = 0): Date {
  const [year, month] = wibDateKey(value).split('-').map(Number);
  const target = new Date(Date.UTC(year, month - 1 + monthOffset, 1));
  return new Date(`${target.toISOString().slice(0, 10)}T00:00:00+07:00`);
}

/** "15 Desember 2026" (WIB). */
export function formatWibDate(value: Date | string): string {
  const [year, month, day] = wibDateKey(value).split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** "15 Desember 2026  10:00" (WIB). Hasilnya sama di server dan browser. */
export function formatDate(value: Date | string): string {
  return `${formatWibDate(value)}  ${wibIso(value).slice(11, 16)}`;
}
