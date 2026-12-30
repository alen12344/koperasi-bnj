'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Store } from 'lucide-react';

export function Footer() {
  const pathname = usePathname();
  if (pathname.startsWith('/admin')) return null;

  return (
    <footer className="no-print mt-auto bg-white border-t border-blue-100">
      <div className="max-w-6xl mx-auto px-4 py-8 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm text-slate-600">
        <div>
          <div className="flex items-center gap-2.5 font-bold text-base text-[#1F2937] mb-2">
            <img
              src="/logo-koperasi.jpg"
              alt="Logo Koperasi BNJ"
              className="w-8 h-8 rounded-lg object-contain bg-white border border-blue-100 p-0.5"
            />
            Koperasi BNJ (Bumi Nusantara Jaya)
          </div>
          <p className="leading-relaxed">
            Menyediakan kebutuhan pangan pokok berkualitas: beras, bahan pangan basah,
            bumbu dapur, dan bahan kering dengan harga terjangkau untuk anggota dan masyarakat.
          </p>
        </div>
        <div>
          <h3 className="font-semibold text-[#1F2937] mb-2">Belanja Cepat</h3>
          <ul className="space-y-1.5">
            <li>
              <Link href="/katalog" className="hover:text-[#2F6FD0]">
                Semua Produk
              </Link>
            </li>
            <li>
              <Link href="/keranjang" className="hover:text-[#2F6FD0]">
                Keranjang Belanja
              </Link>
            </li>
            <li>
              <Link href="/pesanan" className="hover:text-[#2F6FD0]">
                Cek Status Pesanan
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h3 className="font-semibold text-[#1F2937] mb-2">Akun & Bantuan</h3>
          <ul className="space-y-1.5">
            <li>
              <Link href="/masuk" className="hover:text-[#2F6FD0]">
                Masuk / Daftar
              </Link>
            </li>
            <li>
              <Link href="/profil" className="hover:text-[#2F6FD0]">
                Profil & Alamat Pengiriman
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-blue-50 py-4 text-center text-xs text-slate-500">
        &copy; {new Date().getFullYear()} Koperasi BNJ (Bumi Nusantara Jaya). Seluruh hak cipta dilindungi.
      </div>
    </footer>
  );
}
