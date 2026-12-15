import { auth } from '@/app/auth';
import { prisma } from '@/lib/prisma';
import type { RoleUser } from '@/prisma/generated/prisma/client';

export class UnauthorizedError extends Error {
  constructor(message = 'Tidak memiliki akses') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export { ACCOUNT_MANAGER_ROLES } from '@/lib/roles';

/**
 * Pastikan request berasal dari user yang sudah login (dan, jika diberikan, memiliki salah satu role).
 * Wajib dipanggil di awal setiap server action admin: proxy.ts hanya melindungi halaman,
 * sedangkan server action tetap bisa dipanggil langsung lewat POST.
 *
 * Status & role dibaca ulang dari database, karena token sesi (JWT) berlaku 30 hari dan tidak ikut
 * berubah saat akun dinonaktifkan atau role-nya diganti.
 */
export async function requireSession(allowedRoles?: RoleUser[]) {
  const session = await auth();

  if (!session?.user?.id) {
    throw new UnauthorizedError('Silakan login terlebih dahulu');
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, status: true },
  });

  if (!user || user.status !== 'Aktif') {
    throw new UnauthorizedError('Akun tidak aktif, silakan hubungi admin');
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    throw new UnauthorizedError();
  }

  return { ...session, user: { ...session.user, id: user.id, role: user.role } };
}
