import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Store } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import {
  formatDateTime,
  formatRupiah,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_COLORS,
} from '@/lib/format';
import { PrintButton } from '@/components/PrintButton';
import type { Order, StoreSettings } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/masuk?next=/invoice/${id}`);
  }

  const [orderRes, setRes] = await Promise.all([
    supabase.from('orders').select('*, items:order_items(*)').eq('id', id).maybeSingle(),
    supabase.from('settings').select('*').eq('id', 1).single(),
  ]);

  if (!orderRes.data) {
    notFound();
  }

  const order = orderRes.data as Order;
  const settings = setRes.data as StoreSettings | null;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-5">
      {/* Bar Aksi (Tidak tercetak) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/pesanan/${order.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2F6FD0] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Detail Pesanan
        </Link>
        <PrintButton />
      </div>

      {/* Area Invoice HTML Cetak */}
      <div className="print-area bg-white rounded-2xl border border-blue-100 shadow-sm p-6 sm:p-10 space-y-6">
        {/* Header Invoice */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="flex items-center gap-3">
            {settings?.logo_url ? (
              <img
                src={settings.logo_url}
                alt="Logo Koperasi BNJ"
                className="w-12 h-12 rounded-xl object-contain"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-[#4A90E2] text-white flex items-center justify-center">
                <Store className="w-6 h-6" />
              </div>
            )}
            <div>
              <h1 className="text-xl font-extrabold text-[#1F2937]">
                {settings?.store_name || 'Koperasi BNJ (Bumi Nusantara Jaya)'}
              </h1>
              <p className="text-xs text-slate-500">
                WhatsApp Admin: {settings?.admin_whatsapp || '-'}
              </p>
            </div>
          </div>

          <div className="sm:text-right">
            <p className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
              INVOICE RESMI
            </p>
            <p className="font-mono text-lg font-extrabold text-[#2F6FD0]">
              {order.invoice_number}
            </p>
            <p className="text-xs text-slate-500">{formatDateTime(order.created_at)}</p>
          </div>
        </div>

        {/* Info Pelanggan & Status */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase text-slate-400">Ditagihkan Kepada</p>
            <p className="font-bold text-[#1F2937]">{order.customer_name}</p>
            <p className="text-slate-600">WA: {order.customer_whatsapp}</p>
            <p className="text-slate-600">{order.shipping_address}</p>
          </div>

          <div className="space-y-1 sm:text-right">
            <p className="text-xs font-bold uppercase text-slate-400">Detail Pembayaran</p>
            <p className="text-slate-700">
              Metode: <strong>{order.payment_method_name}</strong>
            </p>
            <p className="text-slate-700">
              Pengiriman:{' '}
              <strong>
                {order.delivery_method === 'courier' ? 'Kurir Koperasi' : 'Ambil di Tempat'}
              </strong>
            </p>
            <div className="pt-1">
              <span
                className={`inline-block px-3 py-1 rounded-full text-xs font-bold border ${
                  PAYMENT_STATUS_COLORS[order.payment_status]
                }`}
              >
                Status: {PAYMENT_STATUS_LABELS[order.payment_status]}
              </span>
            </div>
          </div>
        </div>

        {/* Tabel Item */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-y border-slate-200 bg-slate-50 text-left text-xs uppercase text-slate-500">
                <th className="py-3 px-3">Produk</th>
                <th className="py-3 px-3 text-right">Harga</th>
                <th className="py-3 px-3 text-center">Jumlah</th>
                <th className="py-3 px-3 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(order.items || []).map((item) => (
                <tr key={item.id}>
                  <td className="py-3 px-3">
                    <p className="font-semibold text-[#1F2937]">{item.product_name}</p>
                    {item.variant_name && (
                      <p className="text-xs text-slate-500">{item.variant_name}</p>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right">{formatRupiah(item.sell_price)}</td>
                  <td className="py-3 px-3 text-center">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="py-3 px-3 text-right font-semibold">
                    {formatRupiah(item.subtotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Total */}
        <div className="border-t border-slate-200 pt-4 flex justify-end">
          <div className="w-full sm:w-64 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal Produk</span>
              <span>{formatRupiah(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Ongkos Kirim</span>
              <span>{formatRupiah(order.shipping_fee)}</span>
            </div>
            <div className="flex justify-between text-base font-extrabold text-[#1F2937] border-t border-slate-200 pt-2">
              <span>Total Tagihan</span>
              <span className="text-[#2F6FD0]">{formatRupiah(order.total_amount)}</span>
            </div>
          </div>
        </div>

        {order.notes && (
          <div className="p-3 rounded-xl bg-slate-50 text-xs text-slate-600">
            <strong>Catatan:</strong> {order.notes}
          </div>
        )}

        <p className="text-center text-xs text-slate-400 pt-4 border-t border-slate-100">
          Terima kasih telah berbelanja di Koperasi BNJ (Bumi Nusantara Jaya). Dokumen ini sah dan
          dihasilkan secara otomatis oleh sistem.
        </p>
      </div>
    </div>
  );
}
