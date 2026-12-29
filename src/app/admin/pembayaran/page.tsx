'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  Loader2,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatDateTime, formatRupiah } from '@/lib/format';
import type { Payment, PaymentMethod, PaymentMethodType, Order } from '@/types/database';

interface PaymentWithOrder extends Payment {
  order?: Order;
  signedUrl?: string;
}

export default function AdminPembayaranPage() {
  const [payments, setPayments] = useState<PaymentWithOrder[]>([]);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form tambah metode pembayaran
  const [pmName, setPmName] = useState('');
  const [pmType, setPmType] = useState<PaymentMethodType>('bank_transfer');
  const [pmAccount, setPmAccount] = useState('');
  const [pmHolder, setPmHolder] = useState('Koperasi BNJ');
  const [pmQris, setPmQris] = useState('');
  const [pmInstr, setPmInstr] = useState('');
  const [savingPm, setSavingPm] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();

    const [payRes, pmRes] = await Promise.all([
      supabase
        .from('payments')
        .select('*, order:orders(*)')
        .order('created_at', { ascending: false }),
      supabase.from('payment_methods').select('*').order('name'),
    ]);

    const rawPayments = (payRes.data as PaymentWithOrder[]) || [];
    const withUrls = await Promise.all(
      rawPayments.map(async (p) => {
        if (p.proof_image_url.startsWith('http')) {
          return { ...p, signedUrl: p.proof_image_url };
        }
        const { data } = await supabase.storage
          .from('payment-proofs')
          .createSignedUrl(p.proof_image_url, 3600);
        return { ...p, signedUrl: data?.signedUrl || '' };
      })
    );

    setPayments(withUrls);
    setMethods((pmRes.data as PaymentMethod[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleVerify(payment: PaymentWithOrder, status: 'verified' | 'rejected') {
    setMsg(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error: payErr } = await supabase
      .from('payments')
      .update({
        status,
        verified_by: user?.id || null,
        verified_at: new Date().toISOString(),
      })
      .eq('id', payment.id);

    if (payErr) {
      setMsg({ type: 'err', text: payErr.message });
      return;
    }

    // Update status pembayaran & pesanan di orders
    const nextPaymentStatus = status === 'verified' ? 'paid' : 'unpaid';
    const nextOrderStatus =
      status === 'verified' && payment.order?.order_status === 'awaiting_payment'
        ? 'processing'
        : payment.order?.order_status || 'awaiting_payment';

    await supabase
      .from('orders')
      .update({
        payment_status: nextPaymentStatus,
        order_status: nextOrderStatus,
      })
      .eq('id', payment.order_id);

    setMsg({
      type: 'ok',
      text:
        status === 'verified'
          ? 'Pembayaran diverifikasi! Status pesanan menjadi Lunas & Diproses.'
          : 'Bukti pembayaran ditolak.',
    });
    await loadData();
  }

  async function handleAddMethod(e: React.FormEvent) {
    e.preventDefault();
    setSavingPm(true);
    setMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.from('payment_methods').insert({
        name: pmName.trim(),
        type: pmType,
        account_number: pmAccount.trim() || null,
        account_name: pmHolder.trim() || null,
        qris_image_url: pmQris.trim() || null,
        instructions: pmInstr.trim() || null,
        is_active: true,
      });

      if (error) {
        setMsg({ type: 'err', text: error.message });
      } else {
        setPmName('');
        setPmAccount('');
        setPmQris('');
        setPmInstr('');
        setMsg({ type: 'ok', text: 'Metode pembayaran baru ditambahkan.' });
        await loadData();
      }
    } finally {
      setSavingPm(false);
    }
  }

  async function toggleMethod(pm: PaymentMethod) {
    const supabase = createClient();
    await supabase
      .from('payment_methods')
      .update({ is_active: !pm.is_active })
      .eq('id', pm.id);
    await loadData();
  }

  async function deleteMethod(id: string) {
    if (!confirm('Hapus metode pembayaran ini?')) return;
    const supabase = createClient();
    await supabase.from('payment_methods').delete().eq('id', id);
    await loadData();
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#1F2937]">Verifikasi &amp; Metode Pembayaran</h1>
        <p className="text-sm text-slate-500">
          Periksa bukti transfer pelanggan dan atur rekening bank / QRIS / COD Koperasi BNJ.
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

      {/* Daftar Bukti Pembayaran */}
      <div className="card-bnj p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#1F2937]">Daftar Bukti Bayar Pelanggan</h2>

        {loading ? (
          <div className="py-8 text-center text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#4A90E2]" />
          </div>
        ) : payments.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            Belum ada bukti pembayaran yang diunggah pelanggan.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {payments.map((p) => (
              <div
                key={p.id}
                className="p-4 rounded-2xl border border-blue-100 bg-white flex flex-col justify-between gap-3"
              >
                <div className="flex gap-4">
                  {p.signedUrl ? (
                    <a
                      href={p.signedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-24 h-24 rounded-xl overflow-hidden border shrink-0 block relative group"
                    >
                      <img
                        src={p.signedUrl}
                        alt="Bukti bayar"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 text-white text-[10px] flex items-center justify-center transition">
                        <ExternalLink className="w-4 h-4" />
                      </span>
                    </a>
                  ) : (
                    <div className="w-24 h-24 rounded-xl bg-slate-100 flex items-center justify-center text-xs text-slate-400 shrink-0">
                      Tanpa Foto
                    </div>
                  )}

                  <div className="min-w-0 text-sm space-y-1">
                    <p className="font-mono font-bold text-[#2F6FD0]">
                      {p.order?.invoice_number || '-'}
                    </p>
                    <p className="font-semibold text-[#1F2937]">
                      Pengirim: {p.sender_name || p.order?.customer_name}
                    </p>
                    <p className="font-bold text-[#1F2937]">
                      {formatRupiah(p.order?.total_amount)}
                    </p>
                    <p className="text-xs text-slate-500">{formatDateTime(p.created_at)}</p>
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        p.status === 'verified'
                          ? 'bg-emerald-100 text-emerald-800'
                          : p.status === 'rejected'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {p.status === 'verified'
                        ? 'Terverifikasi'
                        : p.status === 'rejected'
                        ? 'Ditolak'
                        : 'Menunggu Verifikasi'}
                    </span>
                  </div>
                </div>

                {p.status === 'pending' && (
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-blue-50">
                    <button
                      type="button"
                      onClick={() => handleVerify(p, 'verified')}
                      className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Terima (Lunas)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerify(p, 'rejected')}
                      className="py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" />
                      Tolak
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Kelola Metode Pembayaran */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-bnj p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#1F2937]">Metode Pembayaran Aktif</h2>
          <div className="space-y-3">
            {methods.map((pm) => (
              <div
                key={pm.id}
                className="p-3.5 rounded-xl border border-blue-100 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-bold text-sm text-[#1F2937]">{pm.name}</p>
                  {pm.account_number && (
                    <p className="text-xs text-slate-600">
                      {pm.account_number} a.n. {pm.account_name}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 uppercase">{pm.type}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleMethod(pm)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      pm.is_active
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {pm.is_active ? 'Aktif' : 'Nonaktif'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMethod(pm.id)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={handleAddMethod} className="card-bnj p-5 sm:p-6 space-y-3 h-fit">
          <h2 className="text-lg font-bold text-[#1F2937]">Tambah Metode Pembayaran</h2>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Metode</label>
            <input
              type="text"
              required
              value={pmName}
              onChange={(e) => setPmName(e.target.value)}
              placeholder="Transfer Bank Mandiri"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Tipe</label>
            <select
              value={pmType}
              onChange={(e) => setPmType(e.target.value as PaymentMethodType)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            >
              <option value="bank_transfer">Transfer Bank</option>
              <option value="qris">QRIS</option>
              <option value="cod">COD (Bayar di Tempat)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                No. Rekening (jika bank)
              </label>
              <input
                type="text"
                value={pmAccount}
                onChange={(e) => setPmAccount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Atas Nama</label>
              <input
                type="text"
                value={pmHolder}
                onChange={(e) => setPmHolder(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>

          {pmType === 'qris' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                URL Gambar QRIS
              </label>
              <input
                type="url"
                value={pmQris}
                onChange={(e) => setPmQris(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Instruksi</label>
            <input
              type="text"
              value={pmInstr}
              onChange={(e) => setPmInstr(e.target.value)}
              placeholder="Transfer sesuai nominal lalu unggah bukti bayar."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={savingPm}
            className="w-full py-2.5 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {savingPm ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Tambah Metode
          </button>
        </form>
      </div>
    </div>
  );
}
