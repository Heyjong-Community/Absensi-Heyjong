import type { TargetPeserta } from '@/prisma/generated/prisma/client';

export interface Event {
  id: string;
  nama: string;
  slug: string;
  tanggalPelaksanaan: Date;
  tanggalSelesai: Date;
  isActive: boolean;
  target: TargetPeserta;
  lokasi?: string | null;
  deskripsi?: string | null;
}
