'use server';

import {
  createNewAccessAccount,
  getAccountById,
  getAccountByUsername,
  updateAccessAccount,
} from '@/services/account';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { ACCOUNT_MANAGER_ROLES, requireSession, UnauthorizedError } from '@/lib/authz';
import { canAssignRole, isRoleUser, isStatusUser } from '@/lib/roles';

export type AccessAccountState = {
  success: boolean;
  error: string | null;
};

const MIN_PASSWORD_LENGTH = 6;
const USERNAME_TAKEN = 'Username sudah dipakai akun lain';

function isUniqueViolation(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}

export async function actionNewAccessAccount(
  prevState: AccessAccountState,
  formData: FormData,
): Promise<AccessAccountState> {
  let isSuccess = false;
  try {
    const session = await requireSession(ACCOUNT_MANAGER_ROLES);

    const nama = ((formData.get('nama') as string | null) ?? '').trim();
    const username = ((formData.get('username') as string | null) ?? '').trim();
    const password = (formData.get('password') as string | null) ?? '';
    const role = formData.get('role');
    const status = formData.get('status');

    if (!nama || !username || !password || !role || !status) {
      return { success: false, error: 'Semua field harus diisi' };
    }
    if (/\s/.test(username)) {
      return { success: false, error: 'Username tidak boleh mengandung spasi' };
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      return { success: false, error: `Password minimal ${MIN_PASSWORD_LENGTH} karakter` };
    }
    if (!isRoleUser(role)) {
      return { success: false, error: 'Role tidak valid' };
    }
    if (!isStatusUser(status)) {
      return { success: false, error: 'Status tidak valid' };
    }
    if (!canAssignRole(session.user.role, role)) {
      return { success: false, error: `Kamu tidak boleh membuat akun dengan role ${role}` };
    }
    if (await getAccountByUsername(username)) {
      return { success: false, error: USERNAME_TAKEN };
    }

    await createNewAccessAccount(nama, username, password, role, status);

    isSuccess = true;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { success: false, error: error.message };
    }
    if (isUniqueViolation(error)) {
      return { success: false, error: USERNAME_TAKEN };
    }
    console.log('error - ', error);
    return { success: false, error: 'Gagal buat akun' };
  }

  if (isSuccess) {
    revalidatePath('/account');
    redirect('/account');
  }

  return { success: false, error: null };
}

export async function actionUpdateAccessAccount(
  prevState: AccessAccountState,
  formData: FormData,
): Promise<AccessAccountState> {
  let isSuccess = false;
  try {
    const session = await requireSession(ACCOUNT_MANAGER_ROLES);
    const actor = session.user;

    const accountId = ((formData.get('accountId') as string | null) ?? '').trim();
    const nama = ((formData.get('nama') as string | null) ?? '').trim();
    const username = ((formData.get('username') as string | null) ?? '').trim();
    const password = (formData.get('password') as string | null) ?? '';
    const role = formData.get('role');
    const status = formData.get('status');

    const account = accountId ? await getAccountById(accountId) : null;
    if (!account) {
      return { success: false, error: 'Akun tidak ditemukan' };
    }
    if (!canAssignRole(actor.role, account.role)) {
      return { success: false, error: `Kamu tidak boleh mengubah akun dengan role ${account.role}` };
    }

    if (!nama || !username || !role || !status) {
      return { success: false, error: 'Semua field harus diisi' };
    }
    if (/\s/.test(username)) {
      return { success: false, error: 'Username tidak boleh mengandung spasi' };
    }
    if (password && password.length < MIN_PASSWORD_LENGTH) {
      return { success: false, error: `Password minimal ${MIN_PASSWORD_LENGTH} karakter` };
    }
    if (!isRoleUser(role)) {
      return { success: false, error: 'Role tidak valid' };
    }
    if (!isStatusUser(status)) {
      return { success: false, error: 'Status tidak valid' };
    }
    if (!canAssignRole(actor.role, role)) {
      return { success: false, error: `Kamu tidak boleh memberi role ${role}` };
    }
    // Cegah user mengunci dirinya sendiri keluar dari dashboard.
    if (account.id === actor.id && (role !== account.role || status !== account.status)) {
      return { success: false, error: 'Kamu tidak bisa mengubah role atau status akunmu sendiri' };
    }

    const sameUsername = await getAccountByUsername(username);
    if (sameUsername && sameUsername.id !== account.id) {
      return { success: false, error: USERNAME_TAKEN };
    }

    await updateAccessAccount(account.id, { nama, username, role, status }, password || undefined);

    isSuccess = true;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { success: false, error: error.message };
    }
    if (isUniqueViolation(error)) {
      return { success: false, error: USERNAME_TAKEN };
    }
    console.log('error - ', error);
    return { success: false, error: 'Gagal memperbarui akun' };
  }

  if (isSuccess) {
    revalidatePath('/account');
    redirect('/account');
  }

  return { success: false, error: null };
}
