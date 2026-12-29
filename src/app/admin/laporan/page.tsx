'use client';

import { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2, Loader2, Calendar, TrendingUp } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatDate, formatRupiah } from '@/lib/format';
import type { Expense, Order } from '@/types/database';

export default function AdminLaporanPage() {
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const today = now.toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState(firstDay);
  const [endDate, setEndDate] = useState(today);
  const [orders, setOrders] = useState<Order[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  // Form biaya operasional
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Operasional');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(today);
  const [savingExp, setSavingExp] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();

    const [ordRes, expRes] = await Promise.all([
      supabase
        .from('orders')
        .select('*')
        .eq('payment_status', 'paid')
        .gte('created_at', `${startDate}T00:00:00`)
        .lte('created_at', `${endDate}T23:59:59`),
      supabase
        .from('expenses')
        .select('*')
        .gte('expense_date', startDate)
        .lte('expense_date', endDate)
        .order('expense_date', { ascending: false }),
    ]);

    setOrders((ordRes.data as Order[]) || []);
    setExpenses((expRes.data as Expense[]) || []);
    setLoading(false);
  }, [startDate, endDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    setSavingExp(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      await supabase.from('expenses').insert({
        title: title.trim(),
        category,
        amount: Math.max(0, parseInt(amount, 10) || 0),
        expense_date: expenseDate,
        created_by: user?.id || null,
      });

      setTitle('');
      setAmount('');
      await loadData();
    } finally {
      setSavingExp(false);
    }
  }

  async function handleDeleteExpense(id: string) {
    if (!confirm('Hapus catatan biaya ini?')) return;
    const supabase = createClient();
    await supabase.from('expenses').delete().eq('id', id);
    await loadData();
  }

  // Perhitungan otomatis Struktur Keuangan Bisnis
  const omset = orders.reduce((acc, o) => acc + o.total_amount, 0);
  const hpp = orders.reduce((acc, o) => acc + o.total_cost, 0);
  const labaKotor = omset - hpp;
  const biayaOperasional = expenses.reduce((acc, e) => acc + e.amount, 0);
  const labaBersih = labaKotor - biayaOperasional;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2937]">Laporan Keuangan</h1>
          <p className="text-sm text-slate-500">
            Perhitungan otomatis Omset, HPP, Laba Kotor, Biaya Operasional, dan Laba Bersih.
          </p>
        </div>

        {/* Filter Periode */}
        <div className="card-bnj p-2.5 flex flex-wrap items-center gap-2 text-xs">
          <Calendar className="w-4 h-4 text-[#4A90E2] ml-1" />
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-blue-100"
          />
          <span className="text-slate-400">s.d.</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-blue-100"
          />
        </div>
      </div>

      {/* Struktur Keuangan Bisnis */}
      <div className="card-bnj p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-blue-100 pb-3">
          <TrendingUp className="w-5 h-5 text-[#2F6FD0]" />
          <h2 className="text-lg font-bold text-[#1F2937]">
            Struktur Keuangan Bisnis ({orders.length} Pesanan Lunas)
          </h2>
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

      {/* Catatan Biaya Operasional */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-bnj p-5 space-y-3">
          <h2 className="text-lg font-bold text-[#1F2937]">Rincian Biaya Operasional</h2>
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
                      {exp.category} • {formatDate(exp.expense_date)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-rose-600">{formatRupiah(exp.amount)}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteExpense(exp.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleAddExpense} className="card-bnj p-5 space-y-3 h-fit">
          <h2 className="text-lg font-bold text-[#1F2937]">Catat Biaya Operasional</h2>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Keterangan</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Bensin Kurir / Plastik"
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
              <option value="Kemasan">Kemasan</option>
              <option value="Listrik & Air">Listrik &amp; Air</option>
              <option value="Lainnya">Lainnya</option>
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
          <button
            type="submit"
            disabled={savingExp}
            className="w-full py-2.5 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {savingExp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Simpan Biaya
          </button>
        </form>
      </div>
    </div>
  );
}
