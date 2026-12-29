'use client';

import { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { formatRupiah } from '@/lib/format';

export interface ChartPoint {
  label: string;
  omset: number;
  laba: number;
}

export interface PaymentStat {
  name: string;
  value: number;
}

const PIE_COLORS = ['#4A90E2', '#2F6FD0', '#10B981', '#F59E0B', '#6366F1'];

export function AdminCharts({
  dailyData,
  monthlyData,
  paymentStats,
}: {
  dailyData: ChartPoint[];
  monthlyData: ChartPoint[];
  paymentStats: PaymentStat[];
}) {
  const [mode, setMode] = useState<'daily' | 'monthly'>('daily');
  const activeData = mode === 'daily' ? dailyData : monthlyData;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Grafik Omset & Laba */}
      <div className="lg:col-span-2 card-bnj p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#1F2937]">
              Grafik Omset &amp; Laba Kotor
            </h2>
            <p className="text-xs text-slate-500">Dihitung otomatis dari pesanan berstatus Lunas</p>
          </div>
          <div className="inline-flex rounded-xl bg-[#EAF4FF] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setMode('daily')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition ${
                mode === 'daily' ? 'bg-[#4A90E2] text-white' : 'text-slate-600'
              }`}
            >
              Harian (7 Hari)
            </button>
            <button
              type="button"
              onClick={() => setMode('monthly')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition ${
                mode === 'monthly' ? 'bg-[#4A90E2] text-white' : 'text-slate-600'
              }`}
            >
              Bulanan (6 Bulan)
            </button>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={activeData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => `Rp ${Math.round(Number(v) / 1000)}rb`}
              />
              <Tooltip
                formatter={(value) => formatRupiah(Number(value))}
                contentStyle={{ borderRadius: '12px', borderColor: '#DBEAFE' }}
              />
              <Legend />
              <Bar dataKey="omset" name="Omset" fill="#4A90E2" radius={[6, 6, 0, 0]} />
              <Bar dataKey="laba" name="Laba Kotor" fill="#10B981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Grafik Donat Metode Pembayaran */}
      <div className="card-bnj p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#1F2937]">
            Statistik Metode Pembayaran
          </h2>
          <p className="text-xs text-slate-500">Distribusi metode bayar pesanan</p>
        </div>

        {paymentStats.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-sm text-slate-400">
            Belum ada data transaksi
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={paymentStats}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {paymentStats.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
