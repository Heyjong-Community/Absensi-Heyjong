'use client';

import { actionUpdateProfile, ProfileState } from '@/app/actions/profileAction';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { KeyRound, UserRound } from 'lucide-react';
import { useActionState } from 'react';

const initialState: ProfileState = { success: false, error: null };

const inputClass =
  'h-11 rounded-xl border-[#172536]/10 bg-[#F7F4ED]/30 text-[#172536] placeholder:text-[#172536]/30 focus-visible:border-[#8E2730]/40 focus-visible:ring-[#8E2730]/10';

export default function ProfileForm({ nama }: { nama: string }) {
  const [state, formAction, isPending] = useActionState(actionUpdateProfile, initialState);

  return (
    // key: kosongkan field password setelah berhasil disimpan
    <form key={state.message} action={formAction} className='mt-6'>
      <section className='overflow-hidden rounded-2xl border border-[#172536]/10 bg-white shadow-sm'>
        <div className='grid gap-6 px-6 py-7 sm:px-8 lg:grid-cols-2'>
          <div className='space-y-2 lg:col-span-2'>
            <Label htmlFor='nama' className='flex items-center gap-1.5 text-sm font-bold text-[#172536]'>
              <UserRound className='h-3.5 w-3.5 text-[#8E2730]' />
              Nama Lengkap
            </Label>
            <Input id='nama' name='nama' defaultValue={nama} required className={inputClass} />
          </div>

          <div className='lg:col-span-2'>
            <h3 className='flex items-center gap-1.5 text-sm font-bold text-[#172536]'>
              <KeyRound className='h-3.5 w-3.5 text-[#8E2730]' />
              Ganti Password
            </h3>
            <p className='mt-1 text-xs text-[#172536]/40'>Kosongkan ketiga field di bawah jika tidak ingin mengganti password.</p>
          </div>

          <div className='space-y-2 lg:col-span-2'>
            <Label htmlFor='currentPassword' className='text-sm font-bold text-[#172536]'>
              Password Lama
            </Label>
            <Input
              type='password'
              id='currentPassword'
              name='currentPassword'
              autoComplete='current-password'
              className={inputClass}
            />
          </div>

          <div className='space-y-2'>
            <Label htmlFor='newPassword' className='text-sm font-bold text-[#172536]'>
              Password Baru
            </Label>
            <Input
              type='password'
              id='newPassword'
              name='newPassword'
              placeholder='Minimal 6 karakter'
              minLength={6}
              autoComplete='new-password'
              className={inputClass}
            />
          </div>

          <div className='space-y-2'>
            <Label htmlFor='confirmPassword' className='text-sm font-bold text-[#172536]'>
              Konfirmasi Password Baru
            </Label>
            <Input
              type='password'
              id='confirmPassword'
              name='confirmPassword'
              minLength={6}
              autoComplete='new-password'
              className={inputClass}
            />
          </div>
        </div>

        {(state.error || state.message) && (
          <div className='px-6 pb-6 sm:px-8'>
            {state.error ? (
              <div role='alert' className='rounded-xl border border-red-200 bg-red-50 px-4 py-3'>
                <p className='text-sm font-medium text-red-600'>{state.error}</p>
              </div>
            ) : (
              <div role='status' className='rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3'>
                <p className='text-sm font-medium text-emerald-700'>{state.message}</p>
              </div>
            )}
          </div>
        )}

        <div className='flex justify-end border-t border-[#172536]/10 bg-[#F7F4ED]/40 px-6 py-5 sm:px-8'>
          <Button
            type='submit'
            disabled={isPending}
            className='h-11 rounded-xl bg-[#8E2730] px-6 font-bold text-white shadow-lg shadow-[#8E2730]/10 transition-all hover:-translate-y-0.5 hover:bg-[#a73e47]'
          >
            {isPending ? 'Menyimpan...' : 'Simpan Profil'}
          </Button>
        </div>
      </section>
    </form>
  );
}
