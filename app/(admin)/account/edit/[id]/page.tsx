import { auth } from '@/app/auth';
import { assignableRoles, canAssignRole } from '@/lib/roles';
import { getAccountById } from '@/services/account';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import EditAccountForm from './EditAccountForm';

export const dynamic = 'force-dynamic';

export default async function EditAccessAccountPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [account, session] = await Promise.all([getAccountById(id), auth()]);

  if (!account) {
    notFound();
  }

  const actorRole = session?.user?.role;
  const canEdit = canAssignRole(actorRole, account.role);

  return (
    <main className='min-h-screen w-full bg-[#F7F4ED]'>
      <div className='max-w-5xl px-6 py-8 sm:px-8 lg:px-10'>
        <section>
          <Link
            href='/account'
            className='mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[#172536]/50 transition-colors hover:text-[#8E2730]'
          >
            <ArrowLeft className='h-4 w-4' />
            Kembali ke Akun
          </Link>

          <div className='mb-3 flex items-center gap-2'>
            <span className='h-2 w-2 rounded-full bg-[#EFCB2D]' />
            <span className='text-xs font-bold uppercase tracking-wider text-[#8E2730]/60'>User</span>
          </div>

          <h1 className='text-3xl font-black tracking-tight text-[#172536] sm:text-4xl'>Edit Akun</h1>
          <p className='mt-2 text-sm text-[#172536]/50'>
            Perbarui akun <span className='font-semibold'>@{account.username}</span>.
          </p>
        </section>

        {canEdit ? (
          <EditAccountForm
            account={account}
            roleOptions={assignableRoles(actorRole)}
            isSelf={session?.user?.id === account.id}
          />
        ) : (
          <div role='alert' className='mt-8 rounded-2xl border border-[#172536]/10 bg-white px-6 py-8 text-sm text-[#172536]/70'>
            Kamu tidak punya akses untuk mengubah akun dengan role <span className='font-semibold'>{account.role}</span>.
          </div>
        )}
      </div>
    </main>
  );
}
