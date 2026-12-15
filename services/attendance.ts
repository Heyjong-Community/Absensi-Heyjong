import { prisma } from '@/lib/prisma';
import { StatusAttendee } from '@/types/absen';

export async function getAllAttendee() {
  return prisma.attendance.findMany({
    orderBy: {
      createdAt: 'desc',
    },
    include: {
      event: {
        select: {
          nama: true,
        },
      },
    },
  });
}

/** Cari absensi dengan nama yang sama di event ini (tanpa membedakan huruf besar/kecil). */
export async function findAttendanceByName(eventId: string, nama: string) {
  return prisma.attendance.findFirst({
    where: {
      eventId,
      nama: { equals: nama, mode: 'insensitive' },
    },
  });
}

export async function addAttendance(eventId: string, nama: string, status: StatusAttendee) {
  return prisma.attendance.create({
    data: {
      eventId: eventId,
      nama: nama,
      status: status,
    },
  });
}
