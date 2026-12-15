import { formatWibDate, wibDateKey } from '@/utils/date';

type EventSchedule = {
  isActive: boolean;
  tanggalPelaksanaan: Date;
  tanggalSelesai: Date;
};

/**
 * Absensi terbuka kalau event aktif dan hari ini (WIB) berada di antara hari pelaksanaan
 * dan hari selesai event. Jam tidak dicek, hanya tanggal.
 * Mengembalikan alasan absensi ditutup, atau null kalau absensi terbuka.
 */
export function getAttendanceClosedReason(event: EventSchedule, now: Date = new Date()): string | null {
  if (!event.isActive) {
    return 'Absensi untuk event ini sedang ditutup.';
  }

  const today = wibDateKey(now);
  const firstDay = wibDateKey(event.tanggalPelaksanaan);
  const endDay = wibDateKey(event.tanggalSelesai);
  const lastDay = endDay > firstDay ? endDay : firstDay;

  if (today < firstDay) {
    return `Absensi baru dibuka pada hari event, ${formatWibDate(event.tanggalPelaksanaan)}.`;
  }
  if (today > lastDay) {
    return 'Event ini sudah berakhir, absensi sudah ditutup.';
  }
  return null;
}

/** Rapikan nama: hapus spasi di awal/akhir dan spasi ganda. */
export function normalizeAttendeeName(nama: string): string {
  return nama.trim().replace(/\s+/g, ' ');
}
