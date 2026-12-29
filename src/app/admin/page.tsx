import Link from 'next/link';
import {
  TrendingUp,
  Wallet,
  ShoppingBag,
  AlertTriangle,
  Receipt,
  ArrowRight,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import {
  formatDateTime,
  formatRupiah,
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_COLORS,
  PAYMENT_STATUS_LABELS,
} from '@/lib/format';
import { AdminCharts, type ChartPoint, type PaymentStat } from '@/components/AdminCharts';
import type { Expense, Order, Product, StoreSettings } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminRingkasanPage() {
  const supabase = await createClient();

  const [ordersRes, productsRes, expensesRes, settingsRes] = await Promise.all([
    supabase.from('orders').select('*').order('created_at', { ascending: false }),
    supabase.from('products').select('*').eq('is_active', true).order('stock', { ascending: true }),
    supabase.from('expenses').select('*'),
    supabase.from('settings').select('*').eq('id', 1).single(),
  ]);

  const orders = (ordersRes.data as Order[]) || [];
  const products = (productsRes.data as Product[]) || [];
  const expenses = (expensesRes.data as Expense[]) || [];
  const settings = settingsRes.data as StoreSettings | null;
  const threshold = settings?.low_stock_threshold ?? 5;

  // Hitung metrik otomatis dari pesanan lunas
  const paidOrders = orders.filter((o) => o.payment_status === 'paid');
  const totalOmset = paidOrders.reduce((acc, o) => acc + o.total_amount, 0);
  const totalHpp = paidOrders.reduce((acc, o) => acc + o.total_cost, 0);
  const totalBiaya = expenses.reduce((acc, e) => acc + e.amount, 0);
  const labaBersih = totalOmset - totalHpp - totalBiaya;

  const lowStockProducts = products.filter((p) => p.stock <= threshold);

  // Data grafik harian (7 hari terakhir)
  const dailyMap = new Map<string, { omset: number; laba: number }>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, { omset: 0, laba: 0 });
  }

  for (const o of paidOrders) {
    const key = o.created_at.slice(0, 10);
    if (dailyMap.has(key)) {
      const cur = dailyMap.get(key)!;
      cur.omset += o.total_amount;
      cur.laba += o.total_amount - o.total_cost;
    }
  }

  const dailyData: ChartPoint[] = Array.from(dailyMap.entries()).map(([dateStr, vals]) => ({
    label: new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(
      new Date(dateStr)
    ),
    omset: vals.omset,
    laba: vals.laba,
  }));

  // Data grafik bulanan (6 bulan terakhir)
  const monthlyMap = new Map<string, { omset: number; laba: number }>();
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const key = d.toISOString().slice(0, 7);
    monthlyMap.set(key, { omset: 0, laba: 0 });
  }

  for (const o of paidOrders) {
    const key = o.created_at.slice(0, 7);
    if (monthlyMap.has(key)) {
      const cur = monthlyMap.get(key)!;
      cur.omset += o.total_amount;
      cur.laba += o.total_amount - o.total_cost;
    }
  }

  const monthlyData: ChartPoint[] = Array.from(monthlyMap.entries()).map(([ym, vals]) => ({
    label: new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit' }).format(
      new Date(`${ym}-01`)
    ),
    omset: vals.omset,
    laba: vals.laba,
  }));

  // Statistik Metode Pembayaran
  const pmCount = new Map<string, number>();
  for (const o of orders) {
    if (o.order_status !== 'cancelled') {
      pmCount.set(o.payment_method_name, (pmCount.get(o.payment_method_name) || 0) + 1);
    }
  }
  const paymentStats: PaymentStat[] = Array.from(pmCount.entries()).map(([name, value]) => ({
    name,
    value,
  }));

  const recentOrders = orders.slice(0, 6);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1F2937]">Ringkasan Dashboard</h1>
        <p className="text-sm text-slate-500">
          Pantau omset, HPP, laba bersih, stok menipis, dan transaksi terbaru Koperasi BNJ.
        </p>
      </div>

      {/* Kartu Statistik */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="card-bnj p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Total Omset (Lunas)</span>
            <TrendingUp className="w-4 h-4 text-[#4A90E2]" />
          </div>
          <p className="text-xl font-extrabold text-[#1F2937] mt-2">{formatRupiah(totalOmset)}</p>
        </div>

        <div className="card-bnj p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Total HPP</span>
            <Receipt className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-xl font-extrabold text-[#1F2937] mt-2">{formatRupiah(totalHpp)}</p>
        </div>

        <div className="card-bnj p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Laba Bersih</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <p
            className={`text-xl font-extrabold mt-2 ${
              labaBersih >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {formatRupiah(labaBersih)}
          </p>
        </div>

        <div className="card-bnj p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Jumlah Pesanan</span>
            <ShoppingBag className="w-4 h-4 text-[#2F6FD0]" />
          </div>
          <p className="text-xl font-extrabold text-[#1F2937] mt-2">{orders.length} Pesanan</p>
        </div>

        <div className="card-bnj p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Stok Menipis (&le; {threshold})</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-xl font-extrabold text-rose-600 mt-2">
            {lowStockProducts.length} Produk
          </p>
        </div>
      </div>

      {/* Peringatan Stok Menipis */}
      {lowStockProducts.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-amber-900">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Peringatan Stok Menipis / Habis</p>
              <p className="text-xs mt-0.5">
                {lowStockProducts.map((p) => `${p.name} (${p.stock} ${p.unit})`).join(', ')}
              </p>
            </div>
          </div>
          <Link
            href="/admin/produk"
            className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold shrink-0 text-center"
          >
            Kelola Stok
          </Link>
        </div>
      )}

      {/* Grafik */}
      <AdminCharts dailyData={dailyData} monthlyData={monthlyData} paymentStats={paymentStats} />

      {/* Transaksi Terbaru */}
      <div className="card-bnj p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#1F2937]">Transaksi Terbaru</h2>
          <Link
            href="/admin/pesanan"
            className="text-sm font-semibold text-[#2F6FD0] hover:underline inline-flex items-center gap-1"
          >
            Lihat Semua <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">Belum ada transaksi masuk.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-blue-100 text-xs uppercase text-slate-400">
                  <th className="py-3 pr-4">Invoice</th>
                  <th className="py-3 pr-4">Pelanggan</th>
                  <th className="py-3 pr-4">Total</th>
                  <th className="py-3 pr-4">Pembayaran</th>
                  <th className="py-3 pr-4">Status Pesanan</th>
                  <th className="py-3">Tanggal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-50">
                {recentOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-blue-50/40">
                    <td className="py-3 pr-4 font-mono font-semibold text-[#2F6FD0]">
                      <Link href={`/admin/pesanan?cari=${o.invoice_number}`} className="hover:underline">
                        {o.invoice_number}
                      </Link>
                    </td>
                    <td className="py-3 pr-4 font-medium">{o.customer_name}</td>
                    <td className="py-3 pr-4 font-bold">{formatRupiah(o.total_amount)}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                          PAYMENT_STATUS_COLORS[o.payment_status]
                        }`}
                      >
                        {PAYMENT_STATUS_LABELS[o.payment_status]}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                          ORDER_STATUS_COLORS[o.order_status]
                        }`}
                      >
                        {ORDER_STATUS_LABELS[o.order_status]}
                      </span>
                    </td>
                    <td className="py-3 text-xs text-slate-500">{formatDateTime(o.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
