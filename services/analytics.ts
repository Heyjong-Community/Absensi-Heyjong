import { buildAttendanceReport, monthKey } from '@/lib/attendance-analytics';
import { prisma } from '@/lib/prisma';

/** Ambil data yang dibutuhkan Analisis Kehadiran lalu hitung laporannya. */
export async function getAttendanceReport(bulan: string, batas: number) {
  const [events, members, attendances] = await Promise.all([
    prisma.event.findMany({ select: { id: true, nama: true, tanggalPelaksanaan: true, target: true } }),
    prisma.member.findMany({ select: { id: true, namaLengkap: true, status: true, gender: true, createdAt: true } }),
    prisma.attendance.findMany({ select: { eventId: true, nama: true } }),
  ]);

  const report = buildAttendanceReport({ bulan, batas, events, members, attendances });

  // Bulan yang bisa dipilih: semua bulan yang punya event + bulan ini, terbaru dulu.
  const bulanTersedia = [...new Set([...events.map((event) => monthKey(event.tanggalPelaksanaan)), monthKey(new Date()), bulan])]
    .sort()
    .reverse();

  return { report, bulanTersedia };
}
