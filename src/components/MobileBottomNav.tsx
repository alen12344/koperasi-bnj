'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Grid, ShoppingCart, Package } from 'lucide-react';
import { useCart } from '@/context/CartContext';

export function MobileBottomNav() {
  const pathname = usePathname();
  const { totalItems } = useCart();

  // Sembunyikan di halaman admin dan halaman cetak invoice
  if (pathname.startsWith('/admin') || pathname.startsWith('/invoice')) {
    return null;
  }

  const navItems = [
    { href: '/', label: 'Beranda', icon: Home, active: pathname === '/' },
    {
      href: '/katalog',
      label: 'Katalog',
      icon: Grid,
      active: pathname.startsWith('/katalog') || pathname.startsWith('/produk'),
    },
    {
      href: '/keranjang',
      label: 'Keranjang',
      icon: ShoppingCart,
      active: pathname.startsWith('/keranjang') || pathname.startsWith('/checkout'),
      badge: totalItems,
    },
    {
      href: '/pesanan',
      label: 'Pesanan',
      icon: Package,
      active: pathname.startsWith('/pesanan') || pathname.startsWith('/profil'),
    },
  ];

  return (
    <nav className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur border-t border-blue-100 shadow-[0_-4px_20px_rgba(47,111,208,0.08)]">
      <div className="grid grid-cols-4 h-16">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
                item.active ? 'text-[#2F6FD0]' : 'text-slate-500 hover:text-[#4A90E2]'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-[#10B981] text-white text-[10px] font-bold flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
              {item.active && (
                <span className="absolute top-0 w-8 h-0.5 rounded-full bg-[#2F6FD0]" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
