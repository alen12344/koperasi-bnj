'use client';

import { Suspense, useEffect, useState, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Printer, FileSpreadsheet, Loader2, Calendar } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  formatDate,
  formatDateTime,
  formatRupiah,
  getTodayLocalDate,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
} from '@/lib/format';
import { downloadExcelReport } from '@/lib/exportExcel';
import type { Expense, Order, StoreSettings } from '@/types/database';

function InvoiceHarianContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const today = getTodayLocalDate();
  const selectedDate = searchParams.get('tanggal') || today;

  const [orders, setOrders] = useState<Order[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const [ordRes, expRes, setRes] = await Promise.all([
      supabase
        .from('orders')
        .select('*, items:order_items(*)')
        .gte('created_at', `${selectedDate}T00:00:00`)
        .lte('created_at', `${selectedDate}T23:59:59`)
        .order('created_at', { ascending: true }),
      supabase
        .from('expenses')
        .select('*')
        .eq('expense_date', selectedDate),
      supabase.from('settings').select('*').eq('id', 1).single(),
    ]);
    setOrders((ordRes.data as Order[]) || []);
    setExpenses((expRes.data as Expense[]) || []);
    if (setRes.data) setSettings(setRes.data as StoreSettings);
    setLoading(false);
  }, [selectedDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const paidOrders = orders.filter((o) => o.payment_status === 'paid');
  const omset = paidOrders.reduce((acc, o) => acc + o.total_amount, 0);
  const hpp = paidOrders.reduce((acc, o) => acc + o.total_cost, 0);
  const labaKotor = omset - hpp;
  const biaya = expenses.reduce((acc, e) => acc + e.amount, 0);
  const labaBersih = labaKotor - biaya;

  // Agregasi item terjual hari ini (dari pesanan lunas)
  const itemMap = new Map<
    string,
    { name: string; unit: string; qty: number; omset: number; hpp: number; laba: number }
  >();
  for (const o of paidOrders) {
    for (const it of o.items || []) {
      const label = it.variant_name ? `${it.product_name} (${it.variant_name})` : it.product_name;
      const key = `${label}__${it.unit}`;
      const cur = itemMap.get(key) || {
        name: label,
        unit: it.unit,
        qty: 0,
        omset: 0,
        hpp: 0,
        laba: 0,
      };
      const itemHpp = it.cost_price * it.quantity;
      cur.qty += it.quantity;
      cur.omset += it.subtotal;
      cur.hpp += itemHpp;
      cur.laba += it.subtotal - itemHpp;
      itemMap.set(key, cur);
    }
  }
  const soldItems = Array.from(itemMap.values());

  function handleExportExcel() {
    downloadExcelReport(
      `Invoice-Harian-Koperasi-BNJ-${selectedDate}.xls`,
      `Invoice Keseluruhan Per Hari — ${settings?.store_name || 'Koperasi BNJ'}`,
      `Tanggal: ${formatDate(selectedDate)}`,
      [
        {
          heading: 'Ringkasan Keuangan Hari Ini',
          columns: ['Keterangan', 'Nilai'],
          rows: [
            ['Total Transaksi Masuk', orders.length],
            ['Transaksi Lunas', paidOrders.length],
            ['Omset Penjualan (Lunas)', omset],
            ['HPP (Modal)', hpp],
            ['Laba Kotor', labaKotor],
            ['Biaya Operasional Hari Ini', biaya],
            ['Laba Bersih Hari Ini', labaBersih],
          ],
        },
        {
          heading: 'Daftar Transaksi & Status Penjualan Hari Ini',
          columns: ['Jam', 'No. Invoice', 'Pelanggan', 'Item Terjual', 'Status Bayar', 'Status Pesanan', 'Total (Rp)'],
          rows: orders.map((o) => [
            formatDateTime(o.created_at),
            o.invoice_number,
            o.customer_name,
            (o.items || []).map((i) => `${i.product_name} (${i.quantity} ${i.unit})`).join(', '),
            PAYMENT_STATUS_LABELS[o.payment_status],
            ORDER_STATUS_LABELS[o.order_status],
            o.total_amount,
          ]),
        },
        {
          heading: 'Rekap Item Terjual & Laba (Lunas)',
          columns: ['Produk', 'Satuan', 'Qty Terjual', 'Omset (Rp)', 'HPP (Rp)', 'Laba (Rp)'],
          rows: soldItems.map((it) => [it.name, it.unit, it.qty, it.omset, it.hpp, it.laba]),
        },
      ]
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Bar Kontrol (tidak tercetak) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/laporan"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2F6FD0] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Laporan Keuangan
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-white px-3 py-1.5 rounded-xl border border-blue-100 flex items-center gap-2 text-xs">
            <Calendar className="w-4 h-4 text-[#4A90E2]" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => router.push(`/admin/laporan/invoice-harian?tanggal=${e.target.value}`)}
              className="focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Cetak / Simpan PDF
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Download Excel
          </button>
        </div>
      </div>

      {/* Area Cetak Invoice Harian */}
      <div className="print-area bg-white rounded-2xl border border-blue-100 shadow-sm p-6 sm:p-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="flex items-center gap-3">
            <img
              src={settings?.logo_url || '/logo-koperasi.jpg'}
              alt="Logo Koperasi BNJ"
              className="w-12 h-12 rounded-xl object-contain bg-white border border-slate-200 p-0.5"
            />
            <div>
              <h1 className="text-xl font-extrabold text-[#1F2937]">
                {settings?.store_name || 'Koperasi BNJ (Bumi Nusantara Jaya)'}
              </h1>
              <p className="text-xs text-slate-500">
                Invoice Catatan Keuangan &amp; Penjualan Keseluruhan Per Hari
              </p>
            </div>
          </div>

          <div className="sm:text-right">
            <p className="text-xs uppercase font-semibold text-slate-400">INVOICE HARIAN</p>
            <p className="font-mono text-base font-extrabold text-[#2F6FD0]">
              INV-HARIAN-{selectedDate.replaceAll('-', '')}
            </p>
            <p className="text-xs text-slate-600">{formatDate(selectedDate)}</p>
            <p className="text-[11px] text-slate-400">Dicetak: {formatDateTime(new Date())} WIB</p>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#4A90E2]" />
          </div>
        ) : (
          <>
            {/* Ringkasan Angka */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border">
                <span className="text-slate-500 block">Pesanan Lunas</span>
                <strong className="text-base text-[#1F2937]">
                  {paidOrders.length} / {orders.length}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-100">
                <span className="text-slate-500 block">Omset Lunas</span>
                <strong className="text-base text-[#2F6FD0]">{formatRupiah(omset)}</strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border">
                <span className="text-slate-500 block">HPP (Modal)</span>
                <strong className="text-base text-[#1F2937]">{formatRupiah(hpp)}</strong>
              </div>
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-100">
                <span className="text-slate-500 block">Biaya Ops.</span>
                <strong className="text-base text-rose-700">{formatRupiah(biaya)}</strong>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 col-span-2 sm:col-span-1">
                <span className="text-emerald-700 block font-semibold">Laba Bersih</span>
                <strong className="text-base text-emerald-800">{formatRupiah(labaBersih)}</strong>
              </div>
            </div>

            {/* Tabel Transaksi Hari Ini */}
            <div className="space-y-2">
              <h2 className="font-bold text-sm text-[#1F2937]">
                1. Daftar Penjualan Hari Ini ({orders.length} Transaksi)
              </h2>
              {orders.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">Tidak ada transaksi pada tanggal ini.</p>
              ) : (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-left text-slate-500">
                      <th className="py-2 px-2">Invoice</th>
                      <th className="py-2 px-2">Pelanggan</th>
                      <th className="py-2 px-2">Item Terjual</th>
                      <th className="py-2 px-2">Status</th>
                      <th className="py-2 px-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-2 px-2 font-mono font-semibold text-[#2F6FD0]">
                          {o.invoice_number}
                        </td>
                        <td className="py-2 px-2">{o.customer_name}</td>
                        <td className="py-2 px-2 text-slate-600">
                          {(o.items || [])
                            .map((i) => `${i.product_name} (${i.quantity} ${i.unit})`)
                            .join(', ')}
                        </td>
                        <td className="py-2 px-2">
                          {PAYMENT_STATUS_LABELS[o.payment_status]} •{' '}
                          {ORDER_STATUS_LABELS[o.order_status]}
                        </td>
                        <td className="py-2 px-2 text-right font-bold">
                          {formatRupiah(o.total_amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Tabel Rekap Item Terjual & Laba Hari Ini */}
            <div className="space-y-2">
              <h2 className="font-bold text-sm text-[#1F2937]">
                2. Rekap Item Terjual &amp; Laba Hari Ini (Status Lunas)
              </h2>
              {soldItems.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">Belum ada item lunas pada tanggal ini.</p>
              ) : (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-left text-slate-500">
                      <th className="py-2 px-2">Produk</th>
                      <th className="py-2 px-2 text-center">Qty</th>
                      <th className="py-2 px-2 text-right">Omset</th>
                      <th className="py-2 px-2 text-right">HPP</th>
                      <th className="py-2 px-2 text-right">Laba</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {soldItems.map((it, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-2 font-semibold">{it.name}</td>
                        <td className="py-2 px-2 text-center">
                          {it.qty} {it.unit}
                        </td>
                        <td className="py-2 px-2 text-right">{formatRupiah(it.omset)}</td>
                        <td className="py-2 px-2 text-right">{formatRupiah(it.hpp)}</td>
                        <td className="py-2 px-2 text-right font-bold text-emerald-700">
                          {formatRupiah(it.laba)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}

        <p className="text-center text-[11px] text-slate-400 pt-4 border-t border-slate-100">
          Dokumen Invoice Harian ini dihasilkan otomatis oleh sistem Koperasi BNJ (Bumi Nusantara Jaya).
        </p>
      </div>
    </div>
  );
}

export default function InvoiceHarianPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-slate-500">Memuat invoice harian...</div>}>
      <InvoiceHarianContent />
    </Suspense>
  );
}
