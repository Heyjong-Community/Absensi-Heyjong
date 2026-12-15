// Aman di-import dari client component.
import type { TargetPeserta } from '@/prisma/generated/prisma/client';

export const TARGET_PESERTA_OPTIONS: { value: TargetPeserta; label: string; description: string }[] = [
  { value: 'Semua', label: 'Semua member', description: 'Semua member wajib hadir' },
  { value: 'Pengurus', label: 'Pengurus saja', description: 'Hanya member berstatus Pengurus' },
  { value: 'Manajemen', label: 'Manajemen saja', description: 'Hanya member berstatus Manajemen' },
];

export function isTargetPeserta(value: unknown): value is TargetPeserta {
  return typeof value === 'string' && TARGET_PESERTA_OPTIONS.some((option) => option.value === value);
}

export function targetLabel(target: TargetPeserta): string {
  return TARGET_PESERTA_OPTIONS.find((option) => option.value === target)?.label ?? target;
}

/** Apakah member dengan status ini termasuk target event. */
export function isMemberTargeted(target: TargetPeserta, memberStatus: string): boolean {
  return target === 'Semua' || target === memberStatus;
}
