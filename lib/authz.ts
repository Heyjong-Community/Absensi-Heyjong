import { auth } from '@/app/auth';
import type { RoleUser } from '@/prisma/generated/prisma/client';

export class UnauthorizedError extends Error {
  constructor(message = 'Tidak memiliki akses') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export const ACCOUNT_MANAGER_ROLES: RoleUser[] = ['SuperAdmin', 'Admin'];

/**
 * Pastikan request berasal dari user yang sudah login (dan, jika diberikan, memiliki salah satu role).
 * Wajib dipanggil di awal setiap server action admin: proxy.ts hanya melindungi halaman,
 * sedangkan server action tetap bisa dipanggil langsung lewat POST.
 */
export async function requireSession(allowedRoles?: RoleUser[]) {
  const session = await auth();

  if (!session?.user) {
    throw new UnauthorizedError('Silakan login terlebih dahulu');
  }

  if (allowedRoles && (!session.user.role || !allowedRoles.includes(session.user.role))) {
    throw new UnauthorizedError();
  }

  return session;
}
