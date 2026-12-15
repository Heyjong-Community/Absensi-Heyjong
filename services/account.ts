import { prisma } from '@/lib/prisma';
import type { RoleUser, StatusUser } from '@/prisma/generated/prisma/client';
import { genSaltSync, hashSync } from 'bcrypt-ts';

export async function createNewAccessAccount(
  nama: string,
  username: string,
  password: string,
  role: RoleUser,
  status: StatusUser,
) {
  const salt = genSaltSync(10);
  const hashPassword = hashSync(password, salt);
  return await prisma.user.create({
    data: {
      nama,
      username,
      password: hashPassword,
      role,
      status,
    },
  });
}

export async function getListAccessAccount() {
  return prisma.user.findMany({
    select: {
      id: true,
      nama: true,
      username: true,
      role: true,
      status: true,
    },
  });
}

/** Cari user berdasarkan username (tanpa membedakan huruf besar/kecil). */
export async function getAccountByUsername(username: string) {
  return prisma.user.findFirst({
    where: { username: { equals: username, mode: 'insensitive' } },
    select: { id: true },
  });
}

export async function getAccountById(id: string) {
  return prisma.user.findUnique({
    where: { id },
    select: { id: true, nama: true, username: true, role: true, status: true },
  });
}

export async function updateAccessAccount(
  id: string,
  data: { nama: string; username: string; role: RoleUser; status: StatusUser },
  newPassword?: string,
) {
  return prisma.user.update({
    where: { id },
    data: {
      ...data,
      ...(newPassword ? { password: hashSync(newPassword, genSaltSync(10)) } : {}),
    },
  });
}
