'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Calendar,
  TrendingUp,
  Printer,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  formatDate,
  formatDateTime,
  formatRupiah,
  getTodayLocalDate,
  ORDER_STATUS_COLORS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_COLORS,
  PAYMENT_STATUS_LABELS,
} from '@/lib/format';
import { downloadExcelReport } from '@/lib/exportExcel';
import type { Expense, Order } from '@/types/database';

export default function AdminLaporanPage() {
  const today = getTodayLocalDate();
  const firstDay = `${today.slice(0, 7)}-01`;
  const [currentTime, setCurrentTime] = useState<string>(() => formatDateTime(new Date()));

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(formatDateTime(new Date()));
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const [startDate, setStartDate] = useState(firstDay);
  const [endDate, setEndDate] = useState(today);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Form biaya operasional (tambah & edit)
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Operasional');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(today);
  const [expenseNotes, setExpenseNotes] = useState('');
  const [savingExp, setSavingExp] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();

    const [ordRes, expRes] = await Promise.all([
      supabase
        .from('orders')
        .select('*, items:order_items(*)')
        .gte('created_at', `${startDate}T00:00:00`)
        .lte('created_at', `${endDate}T23:59:59`)
        .order('created_at', { ascending: false }),
      supabase
        .from('expenses')
        .select('*')
        .gte('expense_date', startDate)
        .lte('expense_date', endDate)
        .order('expense_date', { ascending: false }),
    ]);

    setAllOrders((ordRes.data as Order[]) || []);
    setExpenses((expRes.data as Expense[]) || []);
    setLoading(false);
  }, [startDate, endDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    setSavingExp(true);
    try {
      const supabase = createClient();
      const payload = {
        title: title.trim(),
        category,
        amount: Math.max(0, parseInt(amount, 10) || 0),
        expense_date: expenseDate,
        notes: expenseNotes.trim() || null,
      };

      if (editingExpenseId) {
        await supabase.from('expenses').update(payload).eq('id', editingExpenseId);
      } else {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        await supabase.from('expenses').insert({
          ...payload,
          created_by: user?.id || null,
        });
      }

      setEditingExpenseId(null);
      setTitle('');
      setCategory('Operasional');
      setAmount('');
      setExpenseDate(today);
      setExpenseNotes('');
      await loadData();
    } finally {
      setSavingExp(false);
    }
  }

  function startEditExpense(exp: Expense) {
    setEditingExpenseId(exp.id);
    setTitle(exp.title);
    setCategory(exp.category);
    setAmount(String(exp.amount));
    setExpenseDate(exp.expense_date);
    setExpenseNotes(exp.notes || '');
  }

  function cancelEditExpense() {
    setEditingExpenseId(null);
    setTitle('');
    setCategory('Operasional');
    setAmount('');
    setExpenseDate(today);
    setExpenseNotes('');
  }

  async function handleDeleteExpense(id: string) {
    if (!confirm('Hapus catatan biaya ini?')) return;
    const supabase = createClient();
    await supabase.from('expenses').delete().eq('id', id);
    await loadData();
  }

  // Pesanan lunas untuk perhitungan keuangan resmi
  const paidOrders = allOrders.filter((o) => o.payment_status === 'paid');
  const omset = paidOrders.reduce((acc, o) => acc + o.total_amount, 0);
  const hpp = paidOrders.reduce((acc, o) => acc + o.total_cost, 0);
  const labaKotor = omset - hpp;
  const biayaOperasional = expenses.reduce((acc, e) => acc + e.amount, 0);
  const labaBersih = labaKotor - biayaOperasional;

  // Rekap harian
  const dailyMap = new Map<
    string,
    { date: string; orderCount: number; paidCount: number; omset: number; hpp: number; biaya: number }
  >();

  for (const o of allOrders) {
    const d = o.created_at.slice(0, 10);
    const cur = dailyMap.get(d) || { date: d, orderCount: 0, paidCount: 0, omset: 0, hpp: 0, biaya: 0 };
    cur.orderCount += 1;
    if (o.payment_status === 'paid') {
      cur.paidCount += 1;
      cur.omset += o.total_amount;
      cur.hpp += o.total_cost;
    }
    dailyMap.set(d, cur);
  }
  for (const ex of expenses) {
    const d = ex.expense_date;
    const cur = dailyMap.get(d) || { date: d, orderCount: 0, paidCount: 0, omset: 0, hpp: 0, biaya: 0 };
    cur.biaya += ex.amount;
    dailyMap.set(d, cur);
  }
  const dailyRows = Array.from(dailyMap.values()).sort((a, b) => b.date.localeCompare(a.date));

  // Agregasi item terjual (dari pesanan lunas)
  const itemSummaryMap = new Map<
    string,
    { name: string; unit: string; qty: number; omset: number; hpp: number; laba: number }
  >();
  for (const o of paidOrders) {
    for (const it of o.items || []) {
      const key = `${it.product_name}__${it.variant_name || ''}__${it.unit}`;
      const label = it.variant_name ? `${it.product_name} (${it.variant_name})` : it.product_name;
      const cur = itemSummaryMap.get(key) || {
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
      itemSummaryMap.set(key, cur);
    }
  }
  const itemSummaryRows = Array.from(itemSummaryMap.values()).sort((a, b) => b.laba - a.laba);

  // Filter daftar penjualan untuk inspeksi status
  const filteredOrders = allOrders.filter(
    (o) => statusFilter === 'all' || o.payment_status === statusFilter
  );

  function handleExportExcel() {
    downloadExcelReport(
      `Laporan-Keuangan-Koperasi-BNJ-${startDate}-sd-${endDate}.xls`,
      'Laporan Keuangan & Penjualan — Koperasi BNJ (Bumi Nusantara Jaya)',
      `Periode: ${startDate} s.d. ${endDate}`,
      [
        {
          heading: '1. Ringkasan Keuangan Bisnis (Pesanan Lunas)',
          columns: ['Keterangan', 'Nominal (Rp)'],
          rows: [
            ['Total Omset Penjualan (Lunas)', omset],
            ['Harga Pokok Penjualan (HPP)', hpp],
            ['Laba Kotor (Omset - HPP)', labaKotor],
            ['Total Biaya Operasional', biayaOperasional],
            ['Laba Bersih (Laba Kotor - Biaya Operasional)', labaBersih],
          ],
        },
        {
          heading: '2. Rekap Penjualan & Laba Per Hari',
          columns: ['Tanggal', 'Total Pesanan', 'Lunas', 'Omset (Rp)', 'HPP (Rp)', 'Biaya (Rp)', 'Laba Bersih (Rp)'],
          rows: dailyRows.map((d) => [
            d.date,
            d.orderCount,
            d.paidCount,
            d.omset,
            d.hpp,
            d.biaya,
            d.omset - d.hpp - d.biaya,
          ]),
        },
        {
          heading: '3. Laporan Penjualan & Laba Per Item (Pesanan Lunas)',
          columns: ['Nama Produk', 'Satuan', 'Qty Terjual', 'Omset Item (Rp)', 'HPP Item (Rp)', 'Laba Item (Rp)'],
          rows: itemSummaryRows.map((it) => [it.name, it.unit, it.qty, it.omset, it.hpp, it.laba]),
        },
        {
          heading: '4. Rincian Transaksi & Status',
          columns: ['Tanggal', 'No. Invoice', 'Pelanggan', 'Item Terjual', 'Status Bayar', 'Status Pesanan', 'Total (Rp)', 'HPP (Rp)', 'Laba Kotor (Rp)'],
          rows: allOrders.map((o) => [
            formatDateTime(o.created_at),
            o.invoice_number,
            o.customer_name,
            (o.items || []).map((i) => `${i.product_name} (${i.quantity} ${i.unit})`).join(', '),
            PAYMENT_STATUS_LABELS[o.payment_status],
            ORDER_STATUS_LABELS[o.order_status],
            o.total_amount,
            o.total_cost,
            o.total_amount - o.total_cost,
          ]),
        },
        {
          heading: '5. Biaya Operasional & Biaya Lain',
          columns: ['Tanggal', 'Keterangan', 'Kategori', 'Rincian / Catatan', 'Nominal (Rp)'],
          rows: expenses.map((e) => [e.expense_date, e.title, e.category, e.notes || '-', e.amount]),
        },
      ]
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Kontrol */}
      <div className="no-print flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2937]">Laporan Keuangan &amp; Penjualan</h1>
          <p className="text-sm text-slate-500">
            Rekap otomatis Omset, HPP, Laba per Item, Penjualan Harian, serta Cetak PDF &amp; Excel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="card-bnj p-2 flex flex-wrap items-center gap-2 text-xs">
            <Calendar className="w-4 h-4 text-[#4A90E2] ml-1" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-2 py-1 rounded-lg border border-blue-100"
            />
            <span className="text-slate-400">s.d.</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-2 py-1 rounded-lg border border-blue-100"
            />
            <button
              type="button"
              onClick={() => {
                setStartDate(today);
                setEndDate(today);
              }}
              className="px-2.5 py-1 rounded-lg bg-[#EAF4FF] text-[#2F6FD0] font-semibold cursor-pointer"
            >
              Hari Ini
            </button>
          </div>

          <Link
            href={`/admin/laporan/invoice-harian?tanggal=${endDate}`}
            className="px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
          >
            <FileText className="w-4 h-4" />
            Invoice Harian
          </Link>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2.5 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Cetak PDF
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Download Excel
          </button>
        </div>
      </div>

      {/* Area Cetak Laporan */}
      <div className="print-area space-y-6">
        {/* 1. Struktur Keuangan Bisnis */}
        <div className="card-bnj p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-blue-100 pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#2F6FD0]" />
              <h2 className="text-lg font-bold text-[#1F2937]">
                Struktur Keuangan Bisnis ({paidOrders.length} Pesanan Lunas)
              </h2>
            </div>
            <span className="text-xs text-slate-500 text-right">
              Periode: {formatDate(startDate)} — {formatDate(endDate)}
              <br />
              <span className="text-[11px] text-slate-400">Waktu Sistem: {currentTime} WIB</span>
            </span>
          </div>

          {loading ? (
            <div className="py-8 text-center text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#4A90E2]" />
            </div>
          ) : (
            <div className="space-y-3 text-sm sm:text-base">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-700 font-medium">1. Total Omset Penjualan (Lunas)</span>
                <span className="font-bold text-[#1F2937]">{formatRupiah(omset)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-700 font-medium">
                  2. Harga Pokok Penjualan / HPP (Harga Modal × Terjual)
                </span>
                <span className="font-bold text-rose-600">- {formatRupiah(hpp)}</span>
              </div>
              <div className="flex justify-between py-2.5 px-3 rounded-xl bg-blue-50/70 font-bold">
                <span className="text-[#1F2937]">3. Laba Kotor (Omset − HPP)</span>
                <span className="text-[#2F6FD0]">{formatRupiah(labaKotor)}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-700 font-medium">4. Total Biaya Operasional</span>
                <span className="font-bold text-rose-600">- {formatRupiah(biayaOperasional)}</span>
              </div>
              <div
                className={`flex justify-between py-3.5 px-4 rounded-xl font-extrabold text-lg ${
                  labaBersih >= 0
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                <span>5. Laba Bersih (Laba Kotor − Biaya Operasional)</span>
                <span>{formatRupiah(labaBersih)}</span>
              </div>
            </div>
          )}
        </div>

        {/* 2. Rekap Penjualan & Laba Per Hari */}
        <div className="card-bnj p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#1F2937]">Catatan Keuangan &amp; Penjualan Per Hari</h2>
          {dailyRows.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-4">Belum ada data pada periode ini.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-blue-100 text-xs uppercase text-slate-400">
                    <th className="py-2.5 pr-3">Tanggal</th>
                    <th className="py-2.5 pr-3 text-center">Pesanan (Lunas)</th>
                    <th className="py-2.5 pr-3 text-right">Omset</th>
                    <th className="py-2.5 pr-3 text-right">HPP</th>
                    <th className="py-2.5 pr-3 text-right">Biaya</th>
                    <th className="py-2.5 pr-3 text-right">Laba Bersih</th>
                    <th className="no-print py-2.5 text-right">Invoice Harian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-blue-50">
                  {dailyRows.map((d) => {
                    const net = d.omset - d.hpp - d.biaya;
                    return (
                      <tr key={d.date} className="hover:bg-blue-50/40">
                        <td className="py-2.5 pr-3 font-semibold">{formatDate(d.date)}</td>
                        <td className="py-2.5 pr-3 text-center">
                          {d.orderCount} ({d.paidCount} Lunas)
                        </td>
                        <td className="py-2.5 pr-3 text-right font-semibold">{formatRupiah(d.omset)}</td>
                        <td className="py-2.5 pr-3 text-right text-slate-600">{formatRupiah(d.hpp)}</td>
                        <td className="py-2.5 pr-3 text-right text-rose-600">{formatRupiah(d.biaya)}</td>
                        <td
                          className={`py-2.5 pr-3 text-right font-bold ${
                            net >= 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {formatRupiah(net)}
                        </td>
                        <td className="no-print py-2.5 text-right">
                          <Link
                            href={`/admin/laporan/invoice-harian?tanggal=${d.date}`}
                            className="px-2.5 py-1 rounded-lg bg-[#EAF4FF] text-[#2F6FD0] hover:bg-blue-100 text-xs font-bold inline-flex items-center gap-1"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Buka
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* 3. Laporan Penjualan & Laba Per Item */}
        <div className="card-bnj p-6 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-[#1F2937]">Laporan Penjualan &amp; Laba Per Item</h2>
            <p className="text-xs text-slate-500">
              Menampilkan seluruh produk yang terjual (dari pesanan berstatus Lunas) beserta laba tiap item.
            </p>
          </div>
          {itemSummaryRows.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-4">Belum ada item terjual berstatus Lunas.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-blue-100 text-xs uppercase text-slate-400">
                    <th className="py-2.5 pr-3">Nama Produk</th>
                    <th className="py-2.5 pr-3 text-center">Qty Terjual</th>
                    <th className="py-2.5 pr-3 text-right">Omset Item</th>
                    <th className="py-2.5 pr-3 text-right">HPP Item</th>
                    <th className="py-2.5 text-right">Laba Item</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-blue-50">
                  {itemSummaryRows.map((it, idx) => (
                    <tr key={idx} className="hover:bg-blue-50/40">
                      <td className="py-2.5 pr-3 font-semibold text-[#1F2937]">{it.name}</td>
                      <td className="py-2.5 pr-3 text-center font-medium">
                        {it.qty} {it.unit}
                      </td>
                      <td className="py-2.5 pr-3 text-right">{formatRupiah(it.omset)}</td>
                      <td className="py-2.5 pr-3 text-right text-slate-600">{formatRupiah(it.hpp)}</td>
                      <td className="py-2.5 text-right font-bold text-emerald-700">
                        {formatRupiah(it.laba)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* 4. Rincian Penjualan & Status Pesanan */}
        <div className="card-bnj p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#1F2937]">
                Rincian Penjualan Terbaca &amp; Status ({filteredOrders.length} Transaksi)
              </h2>
              <p className="text-xs text-slate-500">
                Terlihat jelas item yang dibeli, total, dan status pembayaran/pesanannya.
              </p>
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="no-print px-3 py-1.5 rounded-xl border border-blue-100 text-xs font-semibold"
            >
              <option value="all">Semua Status Bayar</option>
              <option value="paid">Lunas</option>
              <option value="pending_verification">Menunggu Verifikasi</option>
              <option value="unpaid">Belum Dibayar</option>
              <option value="cancelled">Dibatalkan</option>
            </select>
          </div>

          {filteredOrders.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-4">Tidak ada transaksi.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead>
                  <tr className="border-b border-blue-100 text-xs uppercase text-slate-400">
                    <th className="py-2.5 pr-3">Invoice &amp; Tanggal</th>
                    <th className="py-2.5 pr-3">Pelanggan</th>
                    <th className="py-2.5 pr-3">Item Terjual</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-blue-50">
                  {filteredOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-blue-50/40">
                      <td className="py-2.5 pr-3">
                        <Link
                          href={`/invoice/${o.id}`}
                          className="font-mono font-bold text-[#2F6FD0] hover:underline block"
                        >
                          {o.invoice_number}
                        </Link>
                        <span className="text-[11px] text-slate-500">{formatDateTime(o.created_at)}</span>
                      </td>
                      <td className="py-2.5 pr-3 font-medium">{o.customer_name}</td>
                      <td className="py-2.5 pr-3 text-xs text-slate-600">
                        {(o.items || [])
                          .map((i) => `${i.product_name} (${i.quantity} ${i.unit})`)
                          .join(', ')}
                      </td>
                      <td className="py-2.5 pr-3 space-y-1">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            PAYMENT_STATUS_COLORS[o.payment_status]
                          }`}
                        >
                          {PAYMENT_STATUS_LABELS[o.payment_status]}
                        </span>
                        <span
                          className={`inline-block ml-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            ORDER_STATUS_COLORS[o.order_status]
                          }`}
                        >
                          {ORDER_STATUS_LABELS[o.order_status]}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-bold">{formatRupiah(o.total_amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Catatan Biaya Operasional & Biaya Lain */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-bnj p-5 space-y-3">
          <div>
            <h2 className="text-lg font-bold text-[#1F2937]">
              Rincian Biaya Operasional &amp; Biaya Lain
            </h2>
            <p className="text-xs text-slate-500">
              Catat dan edit sumber pengeluaran operasional (bensin, kemasan, listrik, upah, dll.)
            </p>
          </div>
          {expenses.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Belum ada biaya operasional tercatat pada periode ini.
            </p>
          ) : (
            <div className="divide-y divide-blue-50 text-sm">
              {expenses.map((exp) => (
                <div key={exp.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-[#1F2937]">{exp.title}</p>
                    <p className="text-xs text-slate-500">
                      {exp.category} • Tanggal: {formatDate(exp.expense_date)} • Dicatat:{' '}
                      {formatDateTime(exp.created_at)}
                    </p>
                    {exp.notes && (
                      <p className="text-xs text-slate-600 mt-0.5 italic">
                        Rincian: {exp.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-rose-600">{formatRupiah(exp.amount)}</span>
                    <button
                      type="button"
                      onClick={() => startEditExpense(exp)}
                      className="no-print p-1.5 rounded-lg text-[#2F6FD0] hover:bg-[#EAF4FF] cursor-pointer"
                      title="Edit biaya"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteExpense(exp.id)}
                      className="no-print p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                      title="Hapus biaya"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleSaveExpense} className="no-print card-bnj p-5 space-y-3 h-fit">
          <h2 className="text-lg font-bold text-[#1F2937]">
            {editingExpenseId ? 'Edit Biaya Operasional' : 'Catat Biaya Operasional'}
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Keterangan (Biaya dari apa)
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Bensin Kurir / Plastik / Listrik"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Kategori</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            >
              <option value="Operasional">Operasional</option>
              <option value="Transportasi">Transportasi / Kurir</option>
              <option value="Kemasan">Kemasan / Plastik</option>
              <option value="Listrik & Air">Listrik &amp; Air</option>
              <option value="Gaji & Upah">Gaji &amp; Upah</option>
              <option value="Perawatan">Perawatan Alat / Toko</option>
              <option value="Biaya Lainnya">Biaya Lainnya</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Nominal (Rp)</label>
              <input
                type="number"
                min="0"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Rincian / Catatan Tambahan (Opsional)
            </label>
            <textarea
              rows={2}
              value={expenseNotes}
              onChange={(e) => setExpenseNotes(e.target.value)}
              placeholder="Contoh: Beli 5 pack plastik beras ukuran 5kg"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex gap-2">
            {editingExpenseId && (
              <button
                type="button"
                onClick={cancelEditExpense}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold cursor-pointer"
              >
                Batal
              </button>
            )}
            <button
              type="submit"
              disabled={savingExp}
              className="flex-1 py-2.5 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {savingExp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {editingExpenseId ? 'Simpan Perubahan' : 'Simpan Biaya'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
