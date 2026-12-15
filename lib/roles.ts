// Aman di-import dari client component: tidak ada kode server di file ini.
import type { RoleUser, StatusUser } from '@/prisma/generated/prisma/client';

export const ROLE_USER: RoleUser[] = ['SuperAdmin', 'Admin', 'Pengurus', 'Staff', 'Member', 'Volunteer'];
export const STATUS_USER: StatusUser[] = ['Aktif', 'NonAktif'];

/** Role yang boleh membuka & mengelola menu Account. */
export const ACCOUNT_MANAGER_ROLES: RoleUser[] = ['SuperAdmin', 'Admin'];

export function isRoleUser(value: unknown): value is RoleUser {
  return typeof value === 'string' && (ROLE_USER as string[]).includes(value);
}

export function isStatusUser(value: unknown): value is StatusUser {
  return typeof value === 'string' && (STATUS_USER as string[]).includes(value);
}

/** Hanya SuperAdmin yang boleh memberi (atau mengubah akun dengan) role SuperAdmin. */
export function canAssignRole(actorRole: RoleUser | undefined, targetRole: RoleUser): boolean {
  if (!actorRole || !ACCOUNT_MANAGER_ROLES.includes(actorRole)) return false;
  if (targetRole === 'SuperAdmin') return actorRole === 'SuperAdmin';
  return true;
}

/** Role yang bisa dipilih oleh user dengan role `actorRole`. */
export function assignableRoles(actorRole: RoleUser | undefined): RoleUser[] {
  return ROLE_USER.filter((role) => canAssignRole(actorRole, role));
}
