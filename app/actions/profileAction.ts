'use server';

import { requireSession, UnauthorizedError } from '@/lib/authz';
import { getAccountPasswordHash, updateOwnProfile } from '@/services/account';
import { compare } from 'bcrypt-ts';
import { revalidatePath } from 'next/cache';

export type ProfileState = {
  success: boolean;
  error: string | null;
  message?: string;
};

const MIN_PASSWORD_LENGTH = 6;

/** User mengubah profilnya sendiri: nama, dan password (wajib menyertakan password lama). */
export async function actionUpdateProfile(prevState: ProfileState, formData: FormData): Promise<ProfileState> {
  try {
    const session = await requireSession();
    const userId = session.user.id;

    const nama = ((formData.get('nama') as string | null) ?? '').trim();
    const currentPassword = (formData.get('currentPassword') as string | null) ?? '';
    const newPassword = (formData.get('newPassword') as string | null) ?? '';
    const confirmPassword = (formData.get('confirmPassword') as string | null) ?? '';

    if (!nama) {
      return { success: false, error: 'Nama tidak boleh kosong' };
    }

    const wantsPasswordChange = Boolean(currentPassword || newPassword || confirmPassword);
    if (wantsPasswordChange) {
      if (!currentPassword || !newPassword || !confirmPassword) {
        return { success: false, error: 'Untuk ganti password, isi password lama, password baru, dan konfirmasinya' };
      }
      if (newPassword.length < MIN_PASSWORD_LENGTH) {
        return { success: false, error: `Password baru minimal ${MIN_PASSWORD_LENGTH} karakter` };
      }
      if (newPassword !== confirmPassword) {
        return { success: false, error: 'Konfirmasi password baru tidak sama' };
      }
      const hash = await getAccountPasswordHash(userId);
      if (!hash || !(await compare(currentPassword, hash))) {
        return { success: false, error: 'Password lama salah' };
      }
    }

    await updateOwnProfile(userId, nama, wantsPasswordChange ? newPassword : undefined);
    revalidatePath('/profile');

    return {
      success: true,
      error: null,
      message: wantsPasswordChange ? 'Profil dan password berhasil diperbarui' : 'Profil berhasil diperbarui',
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { success: false, error: error.message };
    }
    console.log('error - ', error);
    return { success: false, error: 'Gagal memperbarui profil' };
  }
}
