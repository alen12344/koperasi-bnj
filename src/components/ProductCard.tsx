'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingCart, Zap, Package, Check } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatRupiah } from '@/lib/format';
import type { Product } from '@/types/database';

interface ProductCardProps {
  product: Product;
  lowStockThreshold?: number;
}

export function ProductCard({ product, lowStockThreshold = 5 }: ProductCardProps) {
  const router = useRouter();
  const { addItem } = useCart();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const activeVariants = (product.variants || []).filter((v) => v.is_active);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    activeVariants.length > 0 ? activeVariants[0].id : ''
  );

  const selectedVariant = activeVariants.find((v) => v.id === selectedVariantId) || null;
  const displayPrice = selectedVariant ? selectedVariant.sell_price : product.sell_price;
  const displayUnit = selectedVariant ? selectedVariant.unit_label : product.unit;
  const multiplier = selectedVariant ? selectedVariant.stock_multiplier : 1;
  const maxAvailableQty = Math.floor(product.stock / multiplier);
  const isOutOfStock = maxAvailableQty <= 0;
  const isLowStock = !isOutOfStock && product.stock <= lowStockThreshold;

  function buildCartPayload() {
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
    const res = addItem(buildCartPayload(), 1);
    if (res.ok) {
      setFeedback({ ok: true, text: 'Masuk keranjang!' });
    } else {
      setFeedback({ ok: false, text: res.message || 'Gagal menambahkan' });
    }
    setTimeout(() => setFeedback(null), 2200);
  }

  function handleBuyNow() {
    const res = addItem(buildCartPayload(), 1);
    if (res.ok) {
      router.push('/checkout');
    } else {
      setFeedback({ ok: false, text: res.message || 'Stok tidak mencukupi' });
      setTimeout(() => setFeedback(null), 2500);
    }
  }

  return (
    <div className="card-bnj overflow-hidden flex flex-col justify-between transition duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      <div>
        <Link
          href={`/produk/${product.slug}`}
          className="block relative aspect-[4/3] bg-gradient-to-br from-[#EAF4FF] to-blue-100/70"
        >
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-[#4A90E2]/50">
              <Package className="w-12 h-12 mb-1" />
              <span className="text-xs font-semibold text-[#2F6FD0]/70">Koperasi BNJ</span>
            </div>
          )}

          {/* Badge Status Stok */}
          {isOutOfStock ? (
            <span className="absolute top-3 left-3 px-3 py-1 rounded-full text-xs font-bold bg-rose-600 text-white shadow-xs">
              Stok Habis
            </span>
          ) : isLowStock ? (
            <span className="absolute top-3 left-3 px-3 py-1 rounded-full text-xs font-bold bg-amber-500 text-white shadow-xs">
              Sisa {product.stock} {product.unit}
            </span>
          ) : (
            <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/90 text-white shadow-xs">
              Tersedia
            </span>
          )}
        </Link>

        <div className="p-4">
          {product.category && (
            <span className="inline-block text-[11px] font-semibold text-[#2F6FD0] bg-[#EAF4FF] px-2.5 py-0.5 rounded-full mb-1.5">
              {product.category.name}
            </span>
          )}
          <Link
            href={`/produk/${product.slug}`}
            className="block font-bold text-[#1F2937] text-base hover:text-[#2F6FD0] line-clamp-1"
          >
            {product.name}
          </Link>

          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-lg font-extrabold text-[#2F6FD0]">
              {formatRupiah(displayPrice)}
            </span>
            <span className="text-xs text-slate-500">/ {displayUnit}</span>
          </div>

          <p className="text-xs text-slate-500 mt-1">
            Stok: <strong className="text-slate-700">{product.stock}</strong> {product.unit}
          </p>

          {activeVariants.length > 0 && (
            <select
              value={selectedVariantId}
              onChange={(e) => setSelectedVariantId(e.target.value)}
              className="mt-2.5 w-full px-3 py-2 rounded-xl border border-blue-100 bg-blue-50/50 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#4A90E2]"
            >
              {activeVariants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} — {formatRupiah(v.sell_price)}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="px-4 pb-4 space-y-2">
        {feedback && (
          <div
            className={`text-xs px-3 py-1.5 rounded-xl font-medium flex items-center gap-1.5 ${
              feedback.ok
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-rose-50 text-rose-700 border border-rose-200'
            }`}
          >
            {feedback.ok && <Check className="w-3.5 h-3.5 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleAddToCart}
            className="py-2.5 px-2 rounded-xl border border-[#4A90E2] text-[#2F6FD0] hover:bg-[#EAF4FF] active:scale-[0.98] font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ShoppingCart className="w-4 h-4 shrink-0" />
            <span>Keranjang</span>
          </button>
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleBuyNow}
            className="py-2.5 px-2 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] active:scale-[0.98] text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition shadow-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Zap className="w-4 h-4 shrink-0" />
            <span>Beli</span>
          </button>
        </div>
      </div>
    </div>
  );
}
