'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Upload,
  MessageCircle,
  FileText,
  Loader2,
  CheckCircle2,
  AlertCircle,
  XCircle,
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
import { createAdminConfirmationLink } from '@/lib/whatsapp';
import type { Order, Payment, PaymentMethod, StoreSettings } from '@/types/database';

export default function DetailPesananPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const isBaru = searchParams.get('baru') === '1';

  const [order, setOrder] = useState<Order | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  const [senderName, setSenderName] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.push('/masuk');
      return;
    }

    const { data: orderData } = await supabase
      .from('orders')
      .select('*, items:order_items(*)')
      .eq('id', params.id)
      .maybeSingle();

    if (!orderData) {
      setLoading(false);
      return;
    }

    const ord = orderData as Order;
    setOrder(ord);
    setSenderName(ord.customer_name);

    const [pmRes, setRes, payRes] = await Promise.all([
      ord.payment_method_id
        ? supabase.from('payment_methods').select('*').eq('id', ord.payment_method_id).maybeSingle()
        : Promise.resolve({ data: null }),
      supabase.from('settings').select('*').eq('id', 1).single(),
      supabase
        .from('payments')
        .select('*')
        .eq('order_id', ord.id)
        .order('created_at', { ascending: false }),
    ]);

    if (pmRes.data) setPaymentMethod(pmRes.data as PaymentMethod);
    if (setRes.data) setSettings(setRes.data as StoreSettings);
    if (payRes.data) setPayments(payRes.data as Payment[]);
    setLoading(false);
  }, [params.id, router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleUploadProof(e: React.FormEvent) {
    e.preventDefault();
    if (!order || !proofFile) return;
    setMsg(null);
    setUploading(true);

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const ext = proofFile.name.split('.').pop() || 'jpg';
      const filePath = `${user.id}/${order.id}-${Date.now()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from('payment-proofs')
        .upload(filePath, proofFile, { upsert: true });

      if (uploadErr) {
        setMsg({ type: 'err', text: 'Gagal mengunggah gambar: ' + uploadErr.message });
        setUploading(false);
        return;
      }

      const { data: signedData } = await supabase.storage
        .from('payment-proofs')
        .createSignedUrl(filePath, 60 * 60 * 24 * 30);

      const proofUrl = signedData?.signedUrl || filePath;

      const { error: insertErr } = await supabase.from('payments').insert({
        order_id: order.id,
        user_id: user.id,
        proof_image_url: filePath,
        sender_name: senderName.trim() || order.customer_name,
        status: 'pending',
      });

      if (insertErr) {
        setMsg({ type: 'err', text: 'Gagal menyimpan data pembayaran: ' + insertErr.message });
        setUploading(false);
        return;
      }

      setMsg({
        type: 'ok',
        text: `Bukti pembayaran berhasil diunggah! Silakan klik tombol Konfirmasi ke Admin via WhatsApp. (${proofUrl ? 'Link siap dikirim' : ''})`,
      });
      setProofFile(null);
      await loadData();
    } catch {
      setMsg({ type: 'err', text: 'Terjadi kesalahan saat mengunggah bukti bayar.' });
    } finally {
      setUploading(false);
    }
  }

  async function handleCancelOrder() {
    if (!order) return;
    if (!confirm('Apakah Anda yakin ingin membatalkan pesanan ini? Stok produk akan dikembalikan.')) {
      return;
    }
    setCancelling(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc('cancel_my_order', { p_order_id: order.id });
      if (error) {
        setMsg({ type: 'err', text: error.message });
      } else {
        setMsg({ type: 'ok', text: 'Pesanan dibatalkan dan stok produk telah dikembalikan.' });
        await loadData();
      }
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#4A90E2] mb-2" />
        Memuat detail pesanan...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 text-center card-bnj mt-8 p-8">
        <p className="font-bold text-lg">Pesanan tidak ditemukan.</p>
        <Link href="/pesanan" className="text-[#2F6FD0] text-sm underline mt-2 inline-block">
          Kembali ke Pesanan Saya
        </Link>
      </div>
    );
  }

  const latestProof = payments[0];
  const invoiceUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/invoice/${order.id}` : '';
  const waAdminUrl = settings
    ? createAdminConfirmationLink({
        adminPhone: settings.admin_whatsapp,
        template: settings.wa_template_admin,
        invoiceNumber: order.invoice_number,
        customerName: order.customer_name,
        totalAmount: order.total_amount,
        paymentMethodName: order.payment_method_name,
        proofUrl: latestProof ? `Sudah diunggah (Lihat Invoice: ${invoiceUrl})` : invoiceUrl,
      })
    : '#';

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <Link
        href="/pesanan"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2F6FD0] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        Kembali ke Pesanan Saya
      </Link>

      {isBaru && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-start gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
          <div>
            <p className="font-bold">Pesanan Berhasil Dibuat!</p>
            <p>
              Invoice <strong>{order.invoice_number}</strong> telah diterbitkan. Silakan lakukan
              pembayaran sesuai instruksi di bawah ini.
            </p>
          </div>
        </div>
      )}

      {msg && (
        <div
          className={`p-4 rounded-2xl text-sm flex items-start gap-2 border ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {msg.type === 'ok' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Header Pesanan */}
      <div className="card-bnj p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="font-mono text-lg font-extrabold text-[#2F6FD0]">
              {order.invoice_number}
            </span>
            <p className="text-xs text-slate-500 mt-0.5">{formatDateTime(order.created_at)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span
              className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                PAYMENT_STATUS_COLORS[order.payment_status]
              }`}
            >
              {PAYMENT_STATUS_LABELS[order.payment_status]}
            </span>
            <span
              className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                ORDER_STATUS_COLORS[order.order_status]
              }`}
            >
              {ORDER_STATUS_LABELS[order.order_status]}
            </span>
          </div>
        </div>

        {/* Instruksi Pembayaran */}
        {order.payment_status !== 'paid' && order.payment_status !== 'cancelled' && (
          <div className="p-4 rounded-2xl bg-[#EAF4FF] border border-blue-200 space-y-2 text-sm">
            <p className="font-bold text-[#1F2937]">
              Instruksi Pembayaran ({order.payment_method_name})
            </p>
            {paymentMethod?.account_number && (
              <p>
                Nomor Rekening: <strong className="text-base">{paymentMethod.account_number}</strong>{' '}
                a.n. <strong>{paymentMethod.account_name}</strong>
              </p>
            )}
            {paymentMethod?.qris_image_url && (
              <img
                src={paymentMethod.qris_image_url}
                alt="QRIS Koperasi BNJ"
                className="w-48 h-48 object-contain rounded-xl bg-white p-2 border"
              />
            )}
            <p>
              Total yang harus dibayar:{' '}
              <strong className="text-lg text-[#2F6FD0]">{formatRupiah(order.total_amount)}</strong>
            </p>
            {paymentMethod?.instructions && (
              <p className="text-slate-600 text-xs">{paymentMethod.instructions}</p>
            )}
          </div>
        )}

        {/* Unggah Bukti Bayar (jika belum lunas dan bukan dibatalkan) */}
        {order.payment_status === 'unpaid' || order.payment_status === 'pending_verification' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <form onSubmit={handleUploadProof} className="p-4 rounded-2xl border border-blue-100 space-y-3">
              <h3 className="font-bold text-sm text-[#1F2937]">Unggah Bukti Pembayaran</h3>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Nama Pengirim</label>
                <input
                  type="text"
                  required
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Foto / Screenshot Bukti Transfer
                </label>
                <input
                  type="file"
                  accept="image/*"
                  required
                  onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                  className="w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#EAF4FF] file:text-[#2F6FD0] file:font-semibold"
                />
              </div>
              <button
                type="submit"
                disabled={uploading || !proofFile}
                className="w-full py-2.5 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>{uploading ? 'Mengunggah...' : 'Kirim Bukti Pembayaran'}</span>
              </button>
            </form>

            {/* Alur WhatsApp 1: Konfirmasi Pembayaran ke Admin */}
            <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 flex flex-col justify-between space-y-3">
              <div>
                <h3 className="font-bold text-sm text-emerald-900">
                  Konfirmasi Pembayaran via WhatsApp
                </h3>
                <p className="text-xs text-emerald-800 mt-1">
                  Setelah transfer atau unggah bukti bayar, klik tombol di bawah untuk mengirim pesan
                  otomatis ke WhatsApp Admin agar pesanan segera diproses.
                </p>
              </div>
              <a
                href={waAdminUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition shadow-xs"
              >
                <MessageCircle className="w-5 h-5" />
                <span>Konfirmasi Pembayaran ke Admin</span>
              </a>
            </div>
          </div>
        ) : null}

        {/* Info Resi jika sudah dikirim */}
        {(order.courier_name || order.tracking_number) && (
          <div className="p-3.5 rounded-xl bg-cyan-50 border border-cyan-200 text-sm text-cyan-900">
            <strong>Info Pengiriman:</strong> {order.courier_name || 'Kurir'} — No. Resi:{' '}
            <strong className="font-mono">{order.tracking_number || '-'}</strong>
          </div>
        )}

        {/* Daftar Produk */}
        <div className="pt-2">
          <h3 className="font-bold text-sm text-[#1F2937] mb-2">Rincian Produk</h3>
          <div className="divide-y divide-blue-50 border border-blue-100 rounded-xl overflow-hidden">
            {(order.items || []).map((item) => (
              <div key={item.id} className="p-3 flex justify-between items-center text-sm bg-white">
                <div>
                  <p className="font-semibold text-[#1F2937]">
                    {item.product_name} {item.variant_name ? `(${item.variant_name})` : ''}
                  </p>
                  <p className="text-xs text-slate-500">
                    {item.quantity} {item.unit} × {formatRupiah(item.sell_price)}
                  </p>
                </div>
                <span className="font-bold text-[#1F2937]">{formatRupiah(item.subtotal)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Total & Tombol Aksi */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-blue-100">
          <div className="text-sm space-y-0.5">
            <p className="text-slate-600">
              Subtotal: {formatRupiah(order.subtotal)} | Ongkir: {formatRupiah(order.shipping_fee)}
            </p>
            <p className="text-lg font-extrabold text-[#2F6FD0]">
              Total: {formatRupiah(order.total_amount)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={`/invoice/${order.id}`}
              className="px-4 py-2.5 rounded-xl border border-[#4A90E2] text-[#2F6FD0] hover:bg-[#EAF4FF] text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <FileText className="w-4 h-4" />
              Lihat &amp; Cetak Invoice
            </Link>
            {order.payment_status === 'unpaid' && order.order_status !== 'cancelled' && (
              <button
                type="button"
                onClick={handleCancelOrder}
                disabled={cancelling}
                className="px-4 py-2.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
                {cancelling ? 'Membatalkan...' : 'Batalkan Pesanan'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
