'use server';

import { addNewEvent, getEventById, getEventBySlug, updateEventById } from '@/services/event';
import { InitState } from '@/types/global';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireSession, UnauthorizedError } from '@/lib/authz';
import { parseWibDateTimeLocal } from '@/utils/date';
import { isTargetPeserta } from '@/lib/event-target';
import type { TargetPeserta } from '@/prisma/generated/prisma/client';

type EventInput = {
  nama: string;
  slug: string;
  tanggalPelaksanaan: Date;
  tanggalSelesai: Date;
  lokasi?: string;
  deskripsi?: string;
  target: TargetPeserta;
};

const SLUG_TAKEN = 'Slug sudah dipakai event lain, gunakan slug yang berbeda';

/** Baca & validasi field form event. Jam diisi dalam WIB lewat input datetime-local. */
function parseEventForm(formData: FormData): { data: EventInput } | { error: string } {
  const get = (key: string) => ((formData.get(key) as string | null) ?? '').trim();

  const nama = get('nama');
  const slug = get('slug');
  const tanggalPelaksanaanRaw = get('tanggalPelaksanaan');
  const tanggalSelesaiRaw = get('tanggalSelesai');

  if (!nama || !slug || !tanggalPelaksanaanRaw || !tanggalSelesaiRaw) {
    return { error: 'Semua field harus diisi' };
  }

  const tanggalPelaksanaan = parseWibDateTimeLocal(tanggalPelaksanaanRaw);
  if (!tanggalPelaksanaan) {
    return { error: 'Format tanggal pelaksanaan tidak valid' };
  }

  const tanggalSelesai = parseWibDateTimeLocal(tanggalSelesaiRaw);
  if (!tanggalSelesai) {
    return { error: 'Format tanggal selesai tidak valid' };
  }

  if (tanggalSelesai < tanggalPelaksanaan) {
    return { error: 'Tanggal selesai tidak boleh sebelum tanggal pelaksanaan' };
  }

  const target = get('target') || 'Semua';
  if (!isTargetPeserta(target)) {
    return { error: 'Target peserta tidak valid' };
  }

  return {
    data: {
      nama,
      slug,
      tanggalPelaksanaan,
      tanggalSelesai,
      lokasi: get('lokasi') || undefined,
      deskripsi: get('deskripsi') || undefined,
      target,
    },
  };
}

export async function actionAddNewEvent(prevState: InitState, formData: FormData): Promise<InitState> {
  let isSuccess = false;

  try {
    await requireSession();

    const parsed = parseEventForm(formData);
    if ('error' in parsed) {
      return { success: false, error: parsed.error };
    }
    const { nama, slug, tanggalPelaksanaan, tanggalSelesai, lokasi, deskripsi, target } = parsed.data;

    if (await getEventBySlug(slug)) {
      return { success: false, error: SLUG_TAKEN };
    }

    await addNewEvent(nama, slug, tanggalPelaksanaan, tanggalSelesai, lokasi, deskripsi, target);

    isSuccess = true;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return { success: false, error: error.message };
    }
    console.log('error - ', error);
    return { success: false, error: 'Gagal buat event' };
  }

  if (isSuccess === true) {
    revalidatePath('/activity');
    redirect('/activity');
  }
  return { success: false, error: null };
}

export async function actionUpdateEvent(formData: FormData): Promise<void> {
  await requireSession();

  try {
    const eventId = ((formData.get('eventId') as string | null) ?? '').trim();
    if (!eventId) {
      throw new Error('Event tidak ditemukan');
    }

    const parsed = parseEventForm(formData);
    if ('error' in parsed) {
      throw new Error(parsed.error);
    }
    const { nama, slug, tanggalPelaksanaan, tanggalSelesai, lokasi, deskripsi, target } = parsed.data;

    const existingEvent = await getEventById(eventId);
    if (!existingEvent) {
      throw new Error('Event tidak ditemukan');
    }

    const sameSlug = await getEventBySlug(slug);
    if (sameSlug && sameSlug.id !== eventId) {
      throw new Error(SLUG_TAKEN);
    }

    await updateEventById(eventId, nama, slug, tanggalPelaksanaan, tanggalSelesai, lokasi, deskripsi, target);
  } catch (error) {
    console.log('error - ', error);
    throw new Error('Gagal memperbarui event');
  }

  // redirect() melempar NEXT_REDIRECT, jadi harus di luar try/catch agar tidak tertangkap sebagai error.
  revalidatePath('/activity');
  redirect('/activity');
}
