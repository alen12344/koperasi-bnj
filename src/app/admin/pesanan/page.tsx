'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Search,
  MessageCircle,
  FileText,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  formatDateTime,
  formatRupiah,
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_COLORS,
  PAYMENT_STATUS_LABELS,
} from '@/lib/format';
import { createCustomerNotificationLink } from '@/lib/whatsapp';
import type { Order, OrderStatus, PaymentStatus, StoreSettings } from '@/types/database';

export default function AdminPesananPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // State edit per order
  const [edits, setEdits] = useState<
    Record<
      string,
      {
        order_status: OrderStatus;
        payment_status: PaymentStatus;
        courier_name: string;
        tracking_number: string;
      }
    >
  >({});

  const loadData = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const [ordRes, setRes] = await Promise.all([
      supabase
        .from('orders')
        .select('*, items:order_items(*)')
        .order('created_at', { ascending: false }),
      supabase.from('settings').select('*').eq('id', 1).single(),
    ]);

    const list = (ordRes.data as Order[]) || [];
    setOrders(list);
    if (setRes.data) setSettings(setRes.data as StoreSettings);

    const initialEdits: typeof edits = {};
    for (const o of list) {
      initialEdits[o.id] = {
        order_status: o.order_status,
        payment_status: o.payment_status,
        courier_name: o.courier_name || '',
        tracking_number: o.tracking_number || '',
      };
    }
    setEdits(initialEdits);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveOrder(orderId: string) {
    const form = edits[orderId];
    if (!form) return;
    setSavingId(orderId);
    setMsg(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('orders')
        .update({
          order_status: form.order_status,
          payment_status: form.payment_status,
          courier_name: form.courier_name.trim() || null,
          tracking_number: form.tracking_number.trim() || null,
        })
        .eq('id', orderId);

      if (error) {
        setMsg({ type: 'err', text: 'Gagal memperbarui pesanan: ' + error.message });
      } else {
        setMsg({
          type: 'ok',
          text:
            form.order_status === 'cancelled'
              ? 'Pesanan dibatalkan dan stok produk otomatis dikembalikan.'
              : 'Status pesanan dan pengiriman berhasil disimpan.',
        });
        await loadData();
      }
    } finally {
      setSavingId(null);
    }
  }

  const filteredOrders = orders.filter((o) => {
    const matchStatus = statusFilter === 'all' || o.order_status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      o.invoice_number.toLowerCase().includes(q) ||
      o.customer_name.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1F2937]">Pesanan &amp; Pengiriman</h1>
        <p className="text-sm text-slate-500">
          Kelola status pesanan, input kurir &amp; nomor resi, cetak invoice, dan kirim update ke
          WhatsApp pelanggan.
        </p>
      </div>

      {msg && (
        <div
          className={`p-3.5 rounded-xl text-sm flex items-center gap-2 border ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {msg.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Filter & Pencarian */}
      <div className="card-bnj p-4 flex flex-col md:flex-row gap-3 justify-between">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              statusFilter === 'all'
                ? 'bg-[#2F6FD0] text-white'
                : 'bg-[#EAF4FF] text-slate-700 hover:bg-blue-100'
            }`}
          >
            Semua ({orders.length})
          </button>
          {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#2F6FD0] text-white'
                  : 'bg-[#EAF4FF] text-slate-700 hover:bg-blue-100'
              }`}
            >
              {ORDER_STATUS_LABELS[st]}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari invoice / nama..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-blue-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#4A90E2]"
          />
        </div>
      </div>

      {loading ? (
        <div className="card-bnj p-10 text-center text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin mx-auto text-[#4A90E2] mb-2" />
          Memuat daftar pesanan...
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="card-bnj p-10 text-center text-slate-500 text-sm">
          Tidak ada pesanan yang cocok dengan filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const form = edits[order.id] || {
              order_status: order.order_status,
              payment_status: order.payment_status,
              courier_name: order.courier_name || '',
              tracking_number: order.tracking_number || '',
            };
            const origin = typeof window !== 'undefined' ? window.location.origin : '';
            const waCustomerUrl = settings
              ? createCustomerNotificationLink({
                  customerPhone: order.customer_whatsapp,
                  template: settings.wa_template_customer,
                  customerName: order.customer_name,
                  invoiceNumber: order.invoice_number,
                  orderStatus: form.order_status,
                  courierName: form.courier_name,
                  trackingNumber: form.tracking_number,
                  invoiceUrl: `${origin}/invoice/${order.id}`,
                })
              : '#';

            return (
              <div key={order.id} className="card-bnj p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-blue-50 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-extrabold text-[#2F6FD0]">
                        {order.invoice_number}
                      </span>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs text-slate-500">
                        {formatDateTime(order.created_at)}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#1F2937] mt-1">
                      {order.customer_name} ({order.customer_whatsapp})
                    </p>
                    <p className="text-xs text-slate-500">{order.shipping_address}</p>
                  </div>

                  <div className="flex flex-wrap gap-2 items-center">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                        PAYMENT_STATUS_COLORS[order.payment_status]
                      }`}
                    >
                      {PAYMENT_STATUS_LABELS[order.payment_status]}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                        ORDER_STATUS_COLORS[order.order_status]
                      }`}
                    >
                      {ORDER_STATUS_LABELS[order.order_status]}
                    </span>
                  </div>
                </div>

                {/* Item Ringkas */}
                <div className="bg-[#EAF4FF]/50 rounded-xl p-3 text-xs space-y-1">
                  {(order.items || []).map((it) => (
                    <div key={it.id} className="flex justify-between">
                      <span>
                        {it.product_name} {it.variant_name ? `(${it.variant_name})` : ''} ×{' '}
                        {it.quantity} {it.unit}
                      </span>
                      <span className="font-semibold">{formatRupiah(it.subtotal)}</span>
                    </div>
                  ))}
                  <div className="border-t border-blue-100 pt-1.5 flex justify-between font-bold text-sm text-[#2F6FD0]">
                    <span>
                      Total ({order.payment_method_name} •{' '}
                      {order.delivery_method === 'courier' ? 'Kurir' : 'Ambil di Tempat'})
                    </span>
                    <span>{formatRupiah(order.total_amount)}</span>
                  </div>
                </div>

                {/* Kontrol Admin */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Status Pesanan
                    </label>
                    <select
                      value={form.order_status}
                      onChange={(e) =>
                        setEdits((prev) => ({
                          ...prev,
                          [order.id]: { ...form, order_status: e.target.value as OrderStatus },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium"
                    >
                      {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Status Pembayaran
                    </label>
                    <select
                      value={form.payment_status}
                      onChange={(e) =>
                        setEdits((prev) => ({
                          ...prev,
                          [order.id]: { ...form, payment_status: e.target.value as PaymentStatus },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium"
                    >
                      {(Object.keys(PAYMENT_STATUS_LABELS) as PaymentStatus[]).map((pst) => (
                        <option key={pst} value={pst}>
                          {PAYMENT_STATUS_LABELS[pst]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nama Kurir
                    </label>
                    <input
                      type="text"
                      value={form.courier_name}
                      onChange={(e) =>
                        setEdits((prev) => ({
                          ...prev,
                          [order.id]: { ...form, courier_name: e.target.value },
                        }))
                      }
                      placeholder="Kurir Internal / JNE / GoSend"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nomor Resi
                    </label>
                    <input
                      type="text"
                      value={form.tracking_number}
                      onChange={(e) =>
                        setEdits((prev) => ({
                          ...prev,
                          [order.id]: { ...form, tracking_number: e.target.value },
                        }))
                      }
                      placeholder="RESI-123456"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={savingId === order.id}
                    onClick={() => handleSaveOrder(order.id)}
                    className="px-4 py-2 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {savingId === order.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    Simpan Perubahan
                  </button>

                  <a
                    href={waCustomerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Kirim ke Pelanggan (WA)
                  </a>

                  <Link
                    href={`/invoice/${order.id}`}
                    className="px-4 py-2 rounded-xl border border-blue-200 text-[#2F6FD0] hover:bg-[#EAF4FF] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <FileText className="w-4 h-4" />
                    Cetak Invoice
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
