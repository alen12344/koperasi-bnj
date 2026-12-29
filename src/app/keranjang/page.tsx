'use client';

import Link from 'next/link';
import { Trash2, Minus, Plus, ShoppingCart, ArrowRight, Package, AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { useCart } from '@/context/CartContext';
import { formatRupiah } from '@/lib/format';

export default function KeranjangPage() {
  const { items, isLoaded, subtotal, updateQuantity, removeItem } = useCart();
  const [warn, setWarn] = useState<string | null>(null);

  if (!isLoaded) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center text-slate-500">
        Memuat keranjang belanja...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="card-bnj p-10 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#EAF4FF] text-[#4A90E2] flex items-center justify-center mx-auto">
            <ShoppingCart className="w-8 h-8" />
          </div>
          <h1 className="text-xl font-bold text-[#1F2937]">Keranjang Belanja Kosong</h1>
          <p className="text-sm text-slate-500">
            Yuk, pilih beras, bahan pangan basah, bumbu dapur, atau bahan kering kebutuhan Anda!
          </p>
          <Link
            href="/katalog"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white font-semibold transition"
          >
            Mulai Belanja <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-[#1F2937]">Keranjang Belanja</h1>

      {warn && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{warn}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daftar Item */}
        <div className="lg:col-span-2 space-y-3">
          {items.map((item) => {
            const maxAllowed = Math.floor(item.maxStock / item.stockMultiplier);
            return (
              <div
                key={`${item.productId}-${item.variantId || 'base'}`}
                className="card-bnj p-4 flex items-center gap-4"
              >
                <div className="w-20 h-20 rounded-xl bg-blue-50 overflow-hidden shrink-0 flex items-center justify-center">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package className="w-8 h-8 text-blue-300" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-[#1F2937] truncate">{item.name}</h3>
                  {item.variantName && (
                    <p className="text-xs text-slate-500">Varian: {item.variantName}</p>
                  )}
                  <p className="text-sm font-semibold text-[#2F6FD0] mt-0.5">
                    {formatRupiah(item.price)} / {item.unit}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center border border-blue-200 rounded-xl bg-white">
                      <button
                        type="button"
                        onClick={() => {
                          setWarn(null);
                          updateQuantity(item.productId, item.variantId, item.quantity - 1);
                        }}
                        className="p-2 text-slate-600 hover:text-[#2F6FD0] cursor-pointer"
                        aria-label="Kurangi"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-10 text-center text-sm font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const res = updateQuantity(
                            item.productId,
                            item.variantId,
                            item.quantity + 1
                          );
                          if (!res.ok && res.message) {
                            setWarn(res.message);
                          } else {
                            setWarn(null);
                          }
                        }}
                        disabled={item.quantity >= maxAllowed}
                        className="p-2 text-slate-600 hover:text-[#2F6FD0] cursor-pointer disabled:opacity-40"
                        aria-label="Tambah"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-bold text-[#1F2937]">
                        {formatRupiah(item.price * item.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeItem(item.productId, item.variantId)}
                        className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                        title="Hapus item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Ringkasan Belanja */}
        <div className="card-bnj p-6 h-fit space-y-4">
          <h2 className="text-lg font-bold text-[#1F2937]">Ringkasan Belanja</h2>
          <div className="space-y-2 text-sm border-b border-blue-100 pb-4">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal Produk</span>
              <span className="font-semibold text-[#1F2937]">{formatRupiah(subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Ongkos Kirim</span>
              <span>Dihitung saat checkout</span>
            </div>
          </div>
          <div className="flex justify-between items-center text-base font-bold">
            <span>Estimasi Total</span>
            <span className="text-xl text-[#2F6FD0]">{formatRupiah(subtotal)}</span>
          </div>

          <Link
            href="/checkout"
            className="w-full py-3.5 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white font-bold flex items-center justify-center gap-2 transition shadow-sm"
          >
            <span>Lanjut ke Checkout</span>
            <ArrowRight className="w-5 h-5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
