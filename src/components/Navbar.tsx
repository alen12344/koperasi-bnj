'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  ShoppingCart,
  User,
  LogOut,
  LayoutDashboard,
  Package,
  Menu,
  X,
  Store,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useCart } from '@/context/CartContext';
import type { Profile } from '@/types/database';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { totalItems } = useCart();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [storeLogo, setStoreLogo] = useState<string>('/logo-koperasi.jpg');
  const [storeName, setStoreName] = useState<string>('Koperasi BNJ');

  // Jangan tampilkan navbar toko di halaman admin atau saat mencetak
  const isAdminRoute = pathname.startsWith('/admin');

  useEffect(() => {
    const supabase = createClient();

    async function loadStoreSettings() {
      const { data } = await supabase
        .from('settings')
        .select('store_name, logo_url')
        .eq('id', 1)
        .maybeSingle();
      if (data?.logo_url) setStoreLogo(data.logo_url);
      if (data?.store_name) setStoreName(data.store_name);
    }
    loadStoreSettings();

    async function loadUser() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          const { data } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', user.id)
            .single();
          setProfile(data || null);
        } else {
          setProfile(null);
        }
      } catch {
        setProfile(null);
      } finally {
        setLoadingAuth(false);
      }
    }

    loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadUser();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  if (isAdminRoute) return null;

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setProfile(null);
    setMobileMenuOpen(false);
    router.push('/');
    router.refresh();
  }

  return (
    <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-blue-100 shadow-sm">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
        {/* Logo */}
        <Link
          href="/"
          className="flex items-center gap-2.5 font-bold text-lg text-[#2F6FD0] shrink-0"
        >
          <img
            src={storeLogo}
            alt="Logo Koperasi BNJ"
            className="w-10 h-10 rounded-xl object-contain bg-white border border-blue-100 p-0.5 shadow-xs"
          />
          <div className="leading-tight">
            <span className="block text-base sm:text-lg text-[#1F2937] max-w-[170px] sm:max-w-none truncate">
              {storeName.includes('Koperasi BNJ') ? 'Koperasi BNJ' : storeName}
            </span>
            <span className="block text-[11px] font-normal text-slate-500 hidden sm:block">
              Bumi Nusantara Jaya
            </span>
          </div>
        </Link>

        {/* Navigasi Desktop */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-700">
          <Link
            href="/"
            className={`hover:text-[#2F6FD0] transition ${
              pathname === '/' ? 'text-[#2F6FD0] font-semibold' : ''
            }`}
          >
            Beranda
          </Link>
          <Link
            href="/katalog"
            className={`hover:text-[#2F6FD0] transition ${
              pathname.startsWith('/katalog') ? 'text-[#2F6FD0] font-semibold' : ''
            }`}
          >
            Katalog Pangan
          </Link>
          {profile && (
            <Link
              href="/pesanan"
              className={`hover:text-[#2F6FD0] transition ${
                pathname.startsWith('/pesanan') ? 'text-[#2F6FD0] font-semibold' : ''
              }`}
            >
              Pesanan Saya
            </Link>
          )}
          {profile?.role === 'admin' && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-[#2F6FD0] hover:bg-blue-100 font-semibold transition"
            >
              <LayoutDashboard className="w-4 h-4" />
              Dashboard Admin
            </Link>
          )}
        </nav>

        {/* Aksi Kanan */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/keranjang"
            className="relative inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#EAF4FF] text-[#2F6FD0] hover:bg-blue-100 transition"
            aria-label="Keranjang Belanja"
          >
            <ShoppingCart className="w-5 h-5" />
            {totalItems > 0 && (
              <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-[#2F6FD0] text-white text-xs font-bold flex items-center justify-center">
                {totalItems}
              </span>
            )}
          </Link>

          {!loadingAuth && (
            <div className="hidden md:flex items-center gap-2">
              {profile ? (
                <>
                  <Link
                    href="/profil"
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-blue-100 hover:bg-[#EAF4FF] text-sm font-medium text-slate-700 transition"
                  >
                    <User className="w-4 h-4 text-[#4A90E2]" />
                    <span className="max-w-[120px] truncate">
                      {profile.full_name || profile.email}
                    </span>
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="inline-flex items-center justify-center w-10 h-10 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    title="Keluar"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/masuk"
                    className="px-4 py-2 rounded-xl text-sm font-semibold text-[#2F6FD0] hover:bg-[#EAF4FF] transition"
                  >
                    Masuk
                  </Link>
                  <Link
                    href="/daftar"
                    className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#4A90E2] hover:bg-[#2F6FD0] text-white shadow-sm transition"
                  >
                    Daftar
                  </Link>
                </>
              )}
            </div>
          )}

          {/* Tombol Menu Mobile */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-blue-100 text-slate-700 hover:bg-[#EAF4FF] cursor-pointer"
            aria-label="Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Menu Mobile Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-blue-100 bg-white px-4 py-4 space-y-2">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-base font-medium text-slate-700 hover:bg-[#EAF4FF]"
          >
            Beranda
          </Link>
          <Link
            href="/katalog"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2.5 rounded-xl text-base font-medium text-slate-700 hover:bg-[#EAF4FF]"
          >
            Katalog Pangan
          </Link>
          {profile ? (
            <>
              <Link
                href="/pesanan"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-base font-medium text-slate-700 hover:bg-[#EAF4FF]"
              >
                <Package className="w-4 h-4 text-[#4A90E2]" />
                Pesanan Saya
              </Link>
              <Link
                href="/profil"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-base font-medium text-slate-700 hover:bg-[#EAF4FF]"
              >
                <User className="w-4 h-4 text-[#4A90E2]" />
                Profil Saya ({profile.full_name})
              </Link>
              {profile.role === 'admin' && (
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-base font-semibold bg-blue-50 text-[#2F6FD0]"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  Dashboard Admin
                </Link>
              )}
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-base font-medium text-rose-600 hover:bg-rose-50 text-left cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Keluar
              </button>
            </>
          ) : (
            <div className="pt-2 grid grid-cols-2 gap-2">
              <Link
                href="/masuk"
                onClick={() => setMobileMenuOpen(false)}
                className="text-center py-2.5 rounded-xl border border-[#4A90E2] text-[#2F6FD0] font-semibold"
              >
                Masuk
              </Link>
              <Link
                href="/daftar"
                onClick={() => setMobileMenuOpen(false)}
                className="text-center py-2.5 rounded-xl bg-[#4A90E2] text-white font-semibold"
              >
                Daftar
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
