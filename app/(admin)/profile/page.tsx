import { auth } from '@/app/auth';
import { getAccountById } from '@/services/account';
import { CheckCircle2, ShieldCheck, UserRound } from 'lucide-react';
import { redirect } from 'next/navigation';
import ProfileForm from './ProfileForm';

export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const session = await auth();
  const account = session?.user?.id ? await getAccountById(session.user.id) : null;

  if (!account) {
    redirect('/login');
  }

  return (
    <main className='min-h-screen w-full bg-[#F7F4ED]'>
      <div className='max-w-5xl px-6 py-8 sm:px-8 lg:px-10'>
        <section>
          <div className='mb-3 flex items-center gap-2'>
            <span className='h-2 w-2 rounded-full bg-[#EFCB2D]' />
            <span className='text-xs font-bold uppercase tracking-wider text-[#8E2730]/60'>Akun Saya</span>
          </div>
          <h1 className='text-3xl font-black tracking-tight text-[#172536] sm:text-4xl'>Profil</h1>
          <p className='mt-2 text-sm text-[#172536]/50'>Informasi akun dan pengaturan password.</p>
        </section>

        <section className='mt-8 flex flex-col gap-4 rounded-2xl border border-[#172536]/10 bg-white px-6 py-5 shadow-sm sm:flex-row sm:items-center sm:px-8'>
          <div className='flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#8E2730] text-white'>
            <UserRound className='h-6 w-6' />
          </div>
          <div className='min-w-0 flex-1'>
            <p className='truncate text-lg font-black text-[#172536]'>{account.nama}</p>
            <p className='text-sm text-[#172536]/50'>@{account.username}</p>
          </div>
          <div className='flex flex-wrap gap-2'>
            <span className='inline-flex items-center gap-1.5 rounded-full bg-[#8E2730]/10 px-3 py-1.5 text-xs font-bold text-[#8E2730]'>
              <ShieldCheck className='h-3.5 w-3.5' />
              {account.role}
            </span>
            <span className='inline-flex items-center gap-1.5 rounded-full bg-[#EFCB2D]/20 px-3 py-1.5 text-xs font-bold text-[#8E2730]'>
              <CheckCircle2 className='h-3.5 w-3.5' />
              {account.status}
            </span>
          </div>
        </section>

        <p className='mt-3 text-xs text-[#172536]/40'>
          Username, role, dan status hanya bisa diubah oleh Admin lewat menu Account.
        </p>

        <ProfileForm nama={account.nama} />
      </div>
    </main>
  );
}
