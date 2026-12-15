'use server';

import { getAttendanceClosedReason, normalizeAttendeeName } from '@/lib/attendance-rules';
import { addAttendance, findAttendanceByName } from '@/services/attendance';
import { getEventById } from '@/services/event';
import { StatusAttendee } from '@/types/absen';
import { InitState } from '@/types/global';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

const STATUS_ATTENDEE: StatusAttendee[] = ['Manajemen', 'Pengurus', 'Staff', 'Member', 'Volunteer'];
const ALREADY_ATTENDED = 'Nama ini sudah tercatat hadir di event ini.';

function isUniqueViolation(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}

export async function actionAddAttendance(prevState: InitState, formData: FormData): Promise<InitState> {
  let isSuccess = false;

  try {
    const eventId = (formData.get('eventId') as string | null) ?? '';
    const nama = normalizeAttendeeName((formData.get('nama') as string | null) ?? '');
    const status = formData.get('status') as StatusAttendee | null;

    if (!nama || !eventId || !status) {
      return { success: false, error: 'Semua field harus diisi' };
    }
    if (!STATUS_ATTENDEE.includes(status)) {
      return { success: false, error: 'Status kehadiran tidak valid' };
    }

    const event = await getEventById(eventId);
    if (!event) {
      return { success: false, error: 'Event tidak ditemukan' };
    }

    const closedReason = getAttendanceClosedReason(event);
    if (closedReason) {
      return { success: false, error: closedReason };
    }

    if (await findAttendanceByName(eventId, nama)) {
      return { success: false, error: ALREADY_ATTENDED };
    }

    await addAttendance(eventId, nama, status);
    isSuccess = true;
  } catch (error) {
    // Dua request bersamaan bisa lolos pengecekan di atas; constraint unik di database yang menahan.
    if (isUniqueViolation(error)) {
      return { success: false, error: ALREADY_ATTENDED };
    }
    console.log('error - ', error);
    return { success: false, error: 'Gagal absen' };
  }

  if (isSuccess === true) {
    revalidatePath('/success');
    redirect('/success');
  }
  return { success: false, error: null };
}
