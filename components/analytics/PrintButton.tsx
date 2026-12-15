'use client';

import { Printer } from 'lucide-react';
import { useEffect } from 'react';

/** Cetak / simpan PDF. Semua detail event yang tertutup dibuka dulu supaya ikut tercetak. */
export default function PrintButton() {
  useEffect(() => {
    const openAll = () => document.querySelectorAll('details[data-print-open]').forEach((el) => el.setAttribute('open', ''));
    window.addEventListener('beforeprint', openAll);
    return () => window.removeEventListener('beforeprint', openAll);
  }, []);

  return (
    <button
      type='button'
      onClick={() => window.print()}
      className='inline-flex h-10 items-center gap-2 rounded-xl border border-[#172536]/10 bg-white px-4 text-sm font-bold text-[#172536]/70 transition-colors hover:text-[#8E2730]'
    >
      <Printer className='h-4 w-4' />
      Cetak / PDF
    </button>
  );
}
