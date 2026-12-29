'use client';

import { Printer } from 'lucide-react';

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="px-4 py-2.5 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-xs cursor-pointer"
    >
      <Printer className="w-4 h-4" />
      <span>Cetak / Simpan PDF</span>
    </button>
  );
}
