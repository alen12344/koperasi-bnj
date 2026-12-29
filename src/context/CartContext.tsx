'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { CartItem } from '@/types/database';

interface CartContextType {
  items: CartItem[];
  isLoaded: boolean;
  totalItems: number;
  subtotal: number;
  addItem: (item: Omit<CartItem, 'quantity'>, qty?: number) => { ok: boolean; message?: string };
  updateQuantity: (productId: string, variantId: string | null, qty: number) => { ok: boolean; message?: string };
  removeItem: (productId: string, variantId: string | null) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);
const STORAGE_KEY = 'koperasi_bnj_cart_v1';

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Muat keranjang dari localStorage saat pertama kali dibuka
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
    } catch {
      // Abaikan jika localStorage corrupt
    } finally {
      setIsLoaded(true);
    }
  }, []);

  // Simpan setiap perubahan keranjang ke localStorage
  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Abaikan error kuota storage
    }
  }, [items, isLoaded]);

  const addItem = useCallback(
    (newItem: Omit<CartItem, 'quantity'>, qty = 1) => {
      const maxAllowedQty = Math.floor(newItem.maxStock / newItem.stockMultiplier);
      if (maxAllowedQty <= 0) {
        return { ok: false, message: 'Stok produk sedang habis.' };
      }

      let result: { ok: boolean; message?: string } = { ok: true };

      setItems((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === newItem.productId && i.variantId === newItem.variantId
        );

        if (idx >= 0) {
          const existing = prev[idx];
          const nextQty = existing.quantity + qty;
          if (nextQty > maxAllowedQty) {
            result = {
              ok: false,
              message: `Maksimal pembelian untuk ${newItem.name} adalah ${maxAllowedQty} ${newItem.unit}.`,
            };
            return prev;
          }
          const updated = [...prev];
          updated[idx] = { ...existing, quantity: nextQty, maxStock: newItem.maxStock };
          return updated;
        }

        if (qty > maxAllowedQty) {
          result = {
            ok: false,
            message: `Stok ${newItem.name} hanya tersisa ${maxAllowedQty} ${newItem.unit}.`,
          };
          return prev;
        }

        return [...prev, { ...newItem, quantity: qty }];
      });

      return result;
    },
    []
  );

  const updateQuantity = useCallback(
    (productId: string, variantId: string | null, qty: number) => {
      if (qty <= 0) {
        setItems((prev) =>
          prev.filter((i) => !(i.productId === productId && i.variantId === variantId))
        );
        return { ok: true };
      }

      let result: { ok: boolean; message?: string } = { ok: true };

      setItems((prev) =>
        prev.map((item) => {
          if (item.productId === productId && item.variantId === variantId) {
            const maxAllowedQty = Math.floor(item.maxStock / item.stockMultiplier);
            if (qty > maxAllowedQty) {
              result = {
                ok: false,
                message: `Jumlah melebihi stok tersedia (${maxAllowedQty} ${item.unit}).`,
              };
              return { ...item, quantity: maxAllowedQty };
            }
            return { ...item, quantity: qty };
          }
          return item;
        })
      );

      return result;
    },
    []
  );

  const removeItem = useCallback((productId: string, variantId: string | null) => {
    setItems((prev) =>
      prev.filter((i) => !(i.productId === productId && i.variantId === variantId))
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalItems = items.reduce((acc, i) => acc + i.quantity, 0);
  const subtotal = items.reduce((acc, i) => acc + i.price * i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        isLoaded,
        totalItems,
        subtotal,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart harus digunakan di dalam CartProvider');
  }
  return ctx;
}
