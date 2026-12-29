'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingCart, Zap, Minus, Plus, Package, CheckCircle2, AlertCircle } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatRupiah } from '@/lib/format';
import type { Product } from '@/types/database';

export function ProductDetailClient({ product }: { product: Product }) {
  const router = useRouter();
  const { addItem } = useCart();
  const activeVariants = (product.variants || []).filter((v) => v.is_active);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    activeVariants.length > 0 ? activeVariants[0].id : ''
  );
  const [qty, setQty] = useState(1);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const selectedVariant = activeVariants.find((v) => v.id === selectedVariantId) || null;
  const displayPrice = selectedVariant ? selectedVariant.sell_price : product.sell_price;
  const displayUnit = selectedVariant ? selectedVariant.unit_label : product.unit;
  const multiplier = selectedVariant ? selectedVariant.stock_multiplier : 1;
  const maxAvailableQty = Math.floor(product.stock / multiplier);
  const isOutOfStock = maxAvailableQty <= 0;

  function buildPayload() {
    return {
      productId: product.id,
      variantId: selectedVariant ? selectedVariant.id : null,
      name: product.name,
      variantName: selectedVariant ? selectedVariant.name : null,
      unit: displayUnit,
      price: displayPrice,
      stockMultiplier: multiplier,
      maxStock: product.stock,
      imageUrl: product.image_url,
    };
  }

  function handleAddToCart() {
    const res = addItem(buildPayload(), qty);
    if (res.ok) {
      setFeedback({ ok: true, text: `${qty} ${displayUnit} ${product.name} ditambahkan ke keranjang.` });
    } else {
      setFeedback({ ok: false, text: res.message || 'Stok tidak mencukupi.' });
    }
  }

  function handleBuyNow() {
    const res = addItem(buildPayload(), qty);
    if (res.ok) {
      router.push('/checkout');
    } else {
      setFeedback({ ok: false, text: res.message || 'Stok tidak mencukupi.' });
    }
  }

  return (
    <div className="card-bnj p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
      {/* Foto Produk */}
      <div className="relative aspect-square rounded-2xl overflow-hidden bg-blue-50 border border-blue-100">
        {product.image_url ? (
          <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-blue-300">
            <Package className="w-20 h-20 mb-2" />
            <span className="text-sm font-medium text-blue-400">Koperasi BNJ</span>
          </div>
        )}
        {isOutOfStock && (
          <span className="absolute top-4 left-4 px-3 py-1.5 rounded-full text-xs font-bold bg-rose-600 text-white">
            Stok Habis
          </span>
        )}
      </div>

      {/* Info & Aksi */}
      <div className="flex flex-col justify-between space-y-6">
        <div className="space-y-3">
          {product.category && (
            <span className="inline-block px-3 py-1 rounded-full bg-[#EAF4FF] text-[#2F6FD0] text-xs font-semibold">
              {product.category.name}
            </span>
          )}
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937]">{product.name}</h1>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#2F6FD0]">
              {formatRupiah(displayPrice)}
            </span>
            <span className="text-sm text-slate-500">/ {displayUnit}</span>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed pt-1">
            {product.description || 'Produk pangan segar dan berkualitas dari Koperasi BNJ.'}
          </p>

          <div className="pt-2 text-sm">
            <span className="text-slate-500">Stok tersedia: </span>
            <span className={`font-bold ${isOutOfStock ? 'text-rose-600' : 'text-emerald-700'}`}>
              {isOutOfStock ? 'Stok Habis (0)' : `${product.stock} ${product.unit}`}
            </span>
          </div>

          {activeVariants.length > 0 && (
            <div className="pt-2">
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Pilih Satuan / Varian:
              </label>
              <div className="flex flex-wrap gap-2">
                {activeVariants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedVariantId(v.id);
                      setQty(1);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-sm font-semibold border transition cursor-pointer ${
                      selectedVariantId === v.id
                        ? 'bg-[#2F6FD0] text-white border-[#2F6FD0]'
                        : 'bg-white text-slate-700 border-blue-200 hover:bg-blue-50'
                    }`}
                  >
                    {v.name} ({formatRupiah(v.sell_price)})
                  </button>
                ))}
              </div>
            </div>
          )}

          {!isOutOfStock && (
            <div className="pt-2">
              <label className="block text-sm font-semibold text-slate-700 mb-2">Jumlah:</label>
              <div className="inline-flex items-center border border-blue-200 rounded-xl bg-white">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-3 text-slate-600 hover:text-[#2F6FD0] cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-12 text-center font-bold text-[#1F2937]">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(maxAvailableQty, q + 1))}
                  className="p-3 text-slate-600 hover:text-[#2F6FD0] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <span className="ml-3 text-xs text-slate-500">
                Maks. {maxAvailableQty} {displayUnit}
              </span>
            </div>
          )}
        </div>

        <div className="space-y-3">
          {feedback && (
            <div
              className={`p-3 rounded-xl text-sm flex items-center gap-2 border ${
                feedback.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {feedback.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleAddToCart}
              className="py-3.5 px-4 rounded-xl border-2 border-[#4A90E2] text-[#2F6FD0] hover:bg-[#EAF4FF] font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-40"
            >
              <ShoppingCart className="w-5 h-5" />
              <span>Tambah ke Keranjang</span>
            </button>
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={handleBuyNow}
              className="py-3.5 px-4 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white font-bold flex items-center justify-center gap-2 transition shadow-sm cursor-pointer disabled:opacity-40"
            >
              <Zap className="w-5 h-5" />
              <span>Beli Langsung</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
