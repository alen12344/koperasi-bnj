import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Package, FileText, ChevronRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import {
  formatDateTime,
  formatRupiah,
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_COLORS,
  PAYMENT_STATUS_LABELS,
} from '@/lib/format';
import type { Order } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function PesananSayaPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/masuk?next=/pesanan');
  }

  const { data } = await supabase
    .from('orders')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  const orders = (data as Order[]) || [];

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1F2937]">Pesanan Saya</h1>
        <p className="text-sm text-slate-500">
          Pantau status pembayaran, pengiriman, unggah bukti bayar, dan cetak invoice Anda.
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="card-bnj p-10 text-center space-y-3">
          <Package className="w-12 h-12 mx-auto text-blue-300" />
          <h2 className="text-lg font-bold text-[#1F2937]">Belum Ada Pesanan</h2>
          <p className="text-sm text-slate-500">
            Anda belum pernah membuat pesanan. Yuk mulai belanja kebutuhan pangan!
          </p>
          <Link
            href="/katalog"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#4A90E2] text-white text-sm font-semibold"
          >
            Lihat Katalog
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="card-bnj p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-50 pb-3">
                <div>
                  <span className="font-mono font-bold text-sm text-[#2F6FD0]">
                    {order.invoice_number}
                  </span>
                  <p className="text-xs text-slate-500">{formatDateTime(order.created_at)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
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

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="text-sm space-y-1">
                  <p className="text-slate-600">
                    Metode Bayar: <strong className="text-[#1F2937]">{order.payment_method_name}</strong>
                  </p>
                  <p className="text-slate-600">
                    Total Tagihan:{' '}
                    <strong className="text-lg text-[#2F6FD0]">
                      {formatRupiah(order.total_amount)}
                    </strong>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/invoice/${order.id}`}
                    className="px-4 py-2 rounded-xl border border-blue-200 text-[#2F6FD0] hover:bg-[#EAF4FF] text-sm font-semibold inline-flex items-center gap-1.5"
                  >
                    <FileText className="w-4 h-4" />
                    Invoice
                  </Link>
                  <Link
                    href={`/pesanan/${order.id}`}
                    className="px-4 py-2 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white text-sm font-semibold inline-flex items-center gap-1.5"
                  >
                    Detail &amp; Bayar
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
