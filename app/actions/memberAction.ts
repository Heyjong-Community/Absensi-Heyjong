'use server';

import { addMemberHeyjong, getMemberById, updateMemberHeyjong } from '@/services/member';
import { InitState } from '@/types/global';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireSession, UnauthorizedError } from '@/lib/authz';

export async function actionAddMemberHeyjong(prevState: InitState, formData: FormData): Promise<InitState> {
  let isSuccess = false;

  try {
    await requireSession();

    const nameLengkap = formData.get('namaLengkap') as string;
    const panggilan = formData.get('panggilan') as string;
    const gender = formData.get('gender') as 'LakiLaki' | 'Perempuan';
    const status = formData.get('status') as 'Manajemen' | 'Pengurus' | 'Staff' | 'Member' | 'Volunteer';

    if (!nameLengkap || !panggilan || !gender || !status) {
      return { success: false, error: 'Semua field harus diisi' };
    }

    await addMemberHeyjong(nameLengkap, panggilan, gender, status);

    isSuccess = true;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { success: false, error: error.message };
    }
    console.log('error - ', error);
    return { success: false, error: 'Gagal tambah member' };
  }

  if (isSuccess === true) {
    revalidatePath('/member');
    redirect('/member');
  }
  return { success: false, error: null };
}

export async function actionUpdateMemberHeyjong(formData: FormData): Promise<void> {
  await requireSession();

  try {
    const memberId = (formData.get('memberId') as string | null) ?? '';
    const namaLengkap = (formData.get('namaLengkap') as string | null) ?? '';
    const panggilan = (formData.get('panggilan') as string | null) ?? '';
    const gender = (formData.get('gender') as 'LakiLaki' | 'Perempuan' | null) ?? null;
    const status =
      (formData.get('status') as 'Manajemen' | 'Pengurus' | 'Staff' | 'Member' | 'Volunteer' | null) ?? null;

    if (!memberId || !namaLengkap || !panggilan || !gender || !status) {
      throw new Error('Semua field wajib diisi');
    }

    const existingMember = await getMemberById(memberId);
    if (!existingMember) {
      throw new Error('Member tidak ditemukan');
    }

    await updateMemberHeyjong(memberId, namaLengkap, panggilan, gender, status);
  } catch (error) {
    console.log('error - ', error);
    throw new Error('Gagal memperbarui member');
  }

  // redirect() melempar NEXT_REDIRECT, jadi harus di luar try/catch agar tidak tertangkap sebagai error.
  revalidatePath('/member');
  redirect('/member');
}
