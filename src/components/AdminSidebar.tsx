'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard,
  ShoppingBag,
  CreditCard,
  Package,
  Tags,
  BarChart3,
  Settings,
  Store,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

const MENU_ITEMS = [
  { href: '/admin', label: 'Ringkasan', icon: LayoutDashboard },
  { href: '/admin/pesanan', label: 'Pesanan & Pengiriman', icon: ShoppingBag },
  { href: '/admin/pembayaran', label: 'Pembayaran', icon: CreditCard },
  { href: '/admin/produk', label: 'Produk', icon: Package },
  { href: '/admin/kategori', label: 'Kategori', icon: Tags },
  { href: '/admin/laporan', label: 'Laporan Keuangan', icon: BarChart3 },
  { href: '/admin/pengaturan', label: 'Pengaturan', icon: Settings },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/masuk');
    router.refresh();
  }

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-blue-100 flex items-center justify-between">
        <Link href="/admin" className="flex items-center gap-2.5 font-bold text-[#1F2937]">
          <img
            src="/logo-koperasi.jpg"
            alt="Logo Koperasi BNJ"
            className="w-9 h-9 rounded-xl object-contain bg-white border border-blue-100 p-0.5"
          />
          <div className="leading-tight">
            <span className="block text-sm">Admin BNJ</span>
            <span className="block text-[11px] font-normal text-slate-500">Koperasi Pangan</span>
          </div>
        </Link>
        <button
          onClick={() => setOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {MENU_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                active
                  ? 'bg-[#4A90E2] text-white shadow-xs font-semibold'
                  : 'text-slate-700 hover:bg-[#EAF4FF] hover:text-[#2F6FD0]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-blue-100 space-y-1">
        <Link
          href="/"
          className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-700 hover:bg-[#EAF4FF] hover:text-[#2F6FD0]"
        >
          <Store className="w-4 h-4" />
          <span>Lihat Toko</span>
        </Link>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 cursor-pointer text-left"
        >
          <LogOut className="w-4 h-4" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Topbar Mobile Admin */}
      <div className="lg:hidden sticky top-0 z-30 bg-white border-b border-blue-100 px-4 h-14 flex items-center justify-between">
        <span className="font-bold text-[#1F2937] text-sm">Dashboard Admin — Koperasi BNJ</span>
        <button
          onClick={() => setOpen(true)}
          className="p-2 rounded-xl border border-blue-100 text-slate-700 hover:bg-[#EAF4FF] cursor-pointer"
          aria-label="Buka menu admin"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Overlay Mobile */}
      {open && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/40"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sidebar Mobile Drawer */}
      <aside
        className={`lg:hidden fixed top-0 left-0 bottom-0 z-50 w-64 bg-white border-r border-blue-100 transform transition-transform ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {navContent}
      </aside>

      {/* Sidebar Desktop */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-blue-100 min-h-screen sticky top-0 h-screen">
        {navContent}
      </aside>
    </>
  );
}
