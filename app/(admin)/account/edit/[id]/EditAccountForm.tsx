'use client';

import { AccessAccountState, actionUpdateAccessAccount } from '@/app/actions/accountAction';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { RoleUser, StatusUser } from '@/prisma/generated/prisma/client';
import { responseState } from '@/types/global';
import { KeyRound, PencilLine, ShieldCheck, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useActionState } from 'react';

interface EditAccountFormProps {
  account: { id: string; nama: string; username: string; role: RoleUser; status: StatusUser };
  roleOptions: RoleUser[];
  isSelf: boolean;
}

const inputClass =
  'h-11 rounded-xl border-[#172536]/10 bg-[#F7F4ED]/30 text-[#172536] placeholder:text-[#172536]/30 focus-visible:border-[#8E2730]/40 focus-visible:ring-[#8E2730]/10';
const selectTriggerClass = 'h-11 w-full rounded-xl border-[#172536]/10 bg-[#F7F4ED]/30 text-[#172536]';

export default function EditAccountForm({ account, roleOptions, isSelf }: EditAccountFormProps) {
  const [state, formAction, isPending] = useActionState<AccessAccountState, FormData>(
    actionUpdateAccessAccount,
    responseState,
  );

  return (
    <form action={formAction} className='mt-8'>
      <input type='hidden' name='accountId' value={account.id} />

      <section className='overflow-hidden rounded-2xl border border-[#172536]/10 bg-white shadow-sm'>
        <div className='border-b border-[#172536]/10 px-6 py-5 sm:px-8'>
          <div className='flex items-center gap-3'>
            <div className='flex h-10 w-10 items-center justify-center rounded-xl bg-[#8E2730]/10'>
              <PencilLine className='h-5 w-5 text-[#8E2730]' />
            </div>
            <div>
              <h2 className='font-black text-[#172536]'>Informasi Akun</h2>
              <p className='mt-0.5 text-xs text-[#172536]/45'>Perbarui data akun akses dashboard.</p>
            </div>
          </div>
        </div>

        <div className='grid gap-6 px-6 py-7 sm:px-8 lg:grid-cols-2'>
          <div className='space-y-2 lg:col-span-2'>
            <Label htmlFor='nama' className='flex items-center gap-1.5 text-sm font-bold text-[#172536]'>
              <UserRound className='h-3.5 w-3.5 text-[#8E2730]' />
              Nama Lengkap
            </Label>
            <Input id='nama' name='nama' defaultValue={account.nama} required className={inputClass} />
          </div>

          <div className='space-y-2'>
            <Label htmlFor='username' className='text-sm font-bold text-[#172536]'>
              Username
            </Label>
            <Input
              id='username'
              name='username'
              defaultValue={account.username}
              pattern='\S+'
              title='Username tidak boleh mengandung spasi'
              required
              className={inputClass}
            />
          </div>

          <div className='space-y-2'>
            <Label htmlFor='password' className='flex items-center gap-1.5 text-sm font-bold text-[#172536]'>
              <KeyRound className='h-3.5 w-3.5 text-[#8E2730]' />
              Password Baru
            </Label>
            <Input
              type='password'
              id='password'
              name='password'
              placeholder='Kosongkan jika tidak diubah'
              minLength={6}
              autoComplete='new-password'
              className={inputClass}
            />
            <p className='text-xs text-[#172536]/40'>Minimal 6 karakter. Kosongkan untuk tetap memakai password lama.</p>
          </div>

          <div className='space-y-2'>
            <Label className='flex items-center gap-1.5 text-sm font-bold text-[#172536]'>
              <ShieldCheck className='h-3.5 w-3.5 text-[#8E2730]' />
              Role Akun
            </Label>
            {isSelf ? (
              <input type='hidden' name='role' value={account.role} />
            ) : null}
            <Select name={isSelf ? undefined : 'role'} defaultValue={account.role} disabled={isSelf} required>
              <SelectTrigger className={selectTriggerClass}>
                <SelectValue placeholder='Pilih role akun' />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {roleOptions.map((role) => (
                    <SelectItem key={role} value={role}>
                      {role}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className='space-y-2'>
            <Label className='text-sm font-bold text-[#172536]'>Status Akun</Label>
            {isSelf ? (
              <input type='hidden' name='status' value={account.status} />
            ) : null}
            <Select name={isSelf ? undefined : 'status'} defaultValue={account.status} disabled={isSelf} required>
              <SelectTrigger className={selectTriggerClass}>
                <SelectValue placeholder='Pilih status akun' />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value='Aktif'>Aktif</SelectItem>
                  <SelectItem value='NonAktif'>Non Aktif</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
            <p className='text-xs text-[#172536]/40'>Akun non aktif tidak bisa login maupun mengubah data.</p>
          </div>

          {isSelf && (
            <p className='text-xs text-[#172536]/50 lg:col-span-2'>
              Ini akunmu sendiri: role dan status tidak bisa diubah dari sini agar kamu tidak terkunci dari dashboard.
            </p>
          )}
        </div>

        {state.error && (
          <div className='px-6 pb-6 sm:px-8'>
            <div role='alert' className='rounded-xl border border-red-200 bg-red-50 px-4 py-3'>
              <p className='text-sm font-medium text-red-600'>{state.error}</p>
            </div>
          </div>
        )}

        <div className='flex flex-col-reverse gap-3 border-t border-[#172536]/10 bg-[#F7F4ED]/40 px-6 py-5 sm:flex-row sm:items-center sm:justify-end sm:px-8'>
          <Link
            href='/account'
            className='inline-flex h-11 items-center justify-center rounded-xl border border-[#172536]/10 px-5 text-sm font-bold text-[#172536]/60 transition-colors hover:bg-white hover:text-[#172536]'
          >
            Batal
          </Link>
          <Button
            type='submit'
            disabled={isPending}
            className='h-11 rounded-xl bg-[#8E2730] px-6 font-bold text-white shadow-lg shadow-[#8E2730]/10 transition-all hover:-translate-y-0.5 hover:bg-[#a73e47]'
          >
            {isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
          </Button>
        </div>
      </section>
    </form>
  );
}
