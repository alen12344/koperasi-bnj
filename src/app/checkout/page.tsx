'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  MapPin,
  Phone,
  User,
  Truck,
  Store,
  CreditCard,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useCart } from '@/context/CartContext';
import { formatRupiah } from '@/lib/format';
import type { DeliveryMethod, PaymentMethod, Profile, StoreSettings } from '@/types/database';

export default function CheckoutPage() {
  const router = useRouter();
  const { items, isLoaded, subtotal, clearCart } = useCart();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [profile, setProfile] = useState<Profile | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);

  // Form checkout
  const [customerName, setCustomerName] = useState('');
  const [customerWhatsapp, setCustomerWhatsapp] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('courier');
  const [selectedPaymentId, setSelectedPaymentId] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    async function initCheckout() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push('/masuk?next=/checkout');
        return;
      }

      const [profRes, payRes, setRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).single(),
        supabase.from('payment_methods').select('*').eq('is_active', true).order('name'),
        supabase.from('settings').select('*').eq('id', 1).single(),
      ]);

      if (profRes.data) {
        const p = profRes.data as Profile;
        setProfile(p);
        setCustomerName(p.full_name || '');
        setCustomerWhatsapp(p.whatsapp || '');
        setShippingAddress(p.address || '');
      }

      const methods = (payRes.data as PaymentMethod[]) || [];
      setPaymentMethods(methods);
      if (methods.length > 0) {
        setSelectedPaymentId(methods[0].id);
      }

      if (setRes.data) {
        setSettings(setRes.data as StoreSettings);
      }

      setLoading(false);
    }

    initCheckout();
  }, [router]);

  const shippingFee = deliveryMethod === 'courier' ? settings?.shipping_fee ?? 10000 : 0;
  const estimatedTotal = subtotal + shippingFee;
  const needsProfileCompletion = !profile?.whatsapp || !profile?.address;

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    if (items.length === 0) {
      setErrorMsg('Keranjang belanja Anda kosong.');
      return;
    }

    if (customerWhatsapp.replace(/\D/g, '').length < 9) {
      setErrorMsg('Nomor WhatsApp wajib diisi dengan benar (minimal 9 digit).');
      return;
    }

    if (!shippingAddress.trim()) {
      setErrorMsg('Alamat lengkap wajib diisi sebelum checkout.');
      return;
    }

    if (!selectedPaymentId) {
      setErrorMsg('Silakan pilih metode pembayaran.');
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();

      // Simpan WhatsApp & alamat ke profil jika sebelumnya kosong (misal pengguna Google Login)
      if (profile && (!profile.whatsapp || !profile.address)) {
        await supabase
          .from('profiles')
          .update({
            full_name: customerName.trim(),
            whatsapp: customerWhatsapp.trim(),
            address: shippingAddress.trim(),
          })
          .eq('id', profile.id);
      }

      const rpcItems = items.map((i) => ({
        product_id: i.productId,
        variant_id: i.variantId,
        quantity: i.quantity,
      }));

      // Panggil fungsi Postgres transaksional (cek stok, row lock, hitung total di server)
      const { data, error } = await supabase.rpc('create_order_with_stock', {
        p_customer_name: customerName.trim(),
        p_customer_whatsapp: customerWhatsapp.trim(),
        p_shipping_address: shippingAddress.trim(),
        p_delivery_method: deliveryMethod,
        p_payment_method_id: selectedPaymentId,
        p_notes: notes.trim(),
        p_items: rpcItems,
      });

      if (error) {
        setErrorMsg(error.message || 'Gagal membuat pesanan. Periksa ketersediaan stok.');
        setSubmitting(false);
        return;
      }

      clearCart();
      const orderId = (data as { order_id: string }).order_id;
      router.push(`/pesanan/${orderId}?baru=1`);
    } catch {
      setErrorMsg('Terjadi kesalahan saat memproses pesanan.');
      setSubmitting(false);
    }
  }

  if (loading || !isLoaded) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#4A90E2] mb-2" />
        Menyiapkan halaman checkout...
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 text-center card-bnj mt-8 p-8 space-y-4">
        <h1 className="text-xl font-bold">Keranjang Belanja Kosong</h1>
        <p className="text-sm text-slate-500">
          Tambahkan produk terlebih dahulu sebelum melakukan checkout.
        </p>
        <Link
          href="/katalog"
          className="inline-block px-6 py-3 rounded-xl bg-[#4A90E2] text-white font-semibold"
        >
          Lihat Katalog Produk
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-[#1F2937]">Checkout Pesanan</h1>

      {needsProfileCompletion && (
        <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-[#2F6FD0] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Lengkapi Data Pengiriman Pertama Anda</p>
            <p>
              Mohon isi Nomor WhatsApp dan Alamat Lengkap di bawah ini. Data akan otomatis
              tersimpan ke profil Anda untuk checkout berikutnya.
            </p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleCheckout} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Data Penerima */}
          <div className="card-bnj p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#1F2937]">1. Data Penerima</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Nama Lengkap
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#4A90E2]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Nomor WhatsApp
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="tel"
                    required
                    value={customerWhatsapp}
                    onChange={(e) => setCustomerWhatsapp(e.target.value)}
                    placeholder="081234567890"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#4A90E2]"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Alamat Lengkap
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <textarea
                  rows={3}
                  required
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Jl. Merdeka No. 10, RT 01/RW 02, Kelurahan, Kecamatan..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#4A90E2]"
                />
              </div>
            </div>
          </div>

          {/* Metode Pengiriman */}
          <div className="card-bnj p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#1F2937]">2. Pilihan Pengiriman</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className={`p-4 rounded-xl border-2 cursor-pointer flex items-start gap-3 transition ${
                  deliveryMethod === 'courier'
                    ? 'border-[#4A90E2] bg-[#EAF4FF]/60'
                    : 'border-slate-200 hover:border-blue-200'
                }`}
              >
                <input
                  type="radio"
                  name="delivery"
                  checked={deliveryMethod === 'courier'}
                  onChange={() => setDeliveryMethod('courier')}
                  className="mt-1"
                />
                <div>
                  <div className="font-bold text-sm flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-[#2F6FD0]" />
                    Diantar Kurir Koperasi
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Ongkir: {formatRupiah(settings?.shipping_fee ?? 10000)}
                  </p>
                </div>
              </label>

              <label
                className={`p-4 rounded-xl border-2 cursor-pointer flex items-start gap-3 transition ${
                  deliveryMethod === 'pickup'
                    ? 'border-[#4A90E2] bg-[#EAF4FF]/60'
                    : 'border-slate-200 hover:border-blue-200'
                }`}
              >
                <input
                  type="radio"
                  name="delivery"
                  checked={deliveryMethod === 'pickup'}
                  onChange={() => setDeliveryMethod('pickup')}
                  className="mt-1"
                />
                <div>
                  <div className="font-bold text-sm flex items-center gap-1.5">
                    <Store className="w-4 h-4 text-[#2F6FD0]" />
                    Ambil di Tempat
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">Gratis (Rp 0)</p>
                </div>
              </label>
            </div>
          </div>

          {/* Metode Pembayaran */}
          <div className="card-bnj p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#1F2937]">3. Metode Pembayaran</h2>
            <div className="space-y-2.5">
              {paymentMethods.map((pm) => (
                <label
                  key={pm.id}
                  className={`p-4 rounded-xl border-2 cursor-pointer flex items-start gap-3 transition ${
                    selectedPaymentId === pm.id
                      ? 'border-[#4A90E2] bg-[#EAF4FF]/60'
                      : 'border-slate-200 hover:border-blue-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="payment_method"
                    checked={selectedPaymentId === pm.id}
                    onChange={() => setSelectedPaymentId(pm.id)}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <div className="font-bold text-sm flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-[#2F6FD0]" />
                      {pm.name}
                    </div>
                    {pm.account_number && (
                      <p className="text-xs text-slate-600 mt-0.5">
                        No. Rekening: <strong>{pm.account_number}</strong> a.n. {pm.account_name}
                      </p>
                    )}
                    {pm.instructions && (
                      <p className="text-xs text-slate-500 mt-0.5">{pm.instructions}</p>
                    )}
                  </div>
                </label>
              ))}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Catatan Pesanan (Opsional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Misal: Tolong ayam dipotong menjadi 8 bagian"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#4A90E2]"
              />
            </div>
          </div>
        </div>

        {/* Ringkasan Checkout */}
        <div className="card-bnj p-6 h-fit space-y-4">
          <h2 className="text-lg font-bold text-[#1F2937]">Ringkasan Pesanan</h2>

          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1 text-sm">
            {items.map((item) => (
              <div
                key={`${item.productId}-${item.variantId || 'base'}`}
                className="flex justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#1F2937] truncate">{item.name}</p>
                  <p className="text-xs text-slate-500">
                    {item.quantity} {item.unit} × {formatRupiah(item.price)}
                  </p>
                </div>
                <span className="font-semibold text-[#1F2937] shrink-0">
                  {formatRupiah(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="border-t border-blue-100 pt-3 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatRupiah(subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Ongkos Kirim</span>
              <span>{formatRupiah(shippingFee)}</span>
            </div>
            <div className="flex justify-between items-center pt-2 border-t border-blue-100 font-bold text-base">
              <span>Total Tagihan</span>
              <span className="text-xl text-[#2F6FD0]">{formatRupiah(estimatedTotal)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white font-bold flex items-center justify-center gap-2 transition shadow-sm cursor-pointer disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-5 h-5" />
            )}
            <span>{submitting ? 'Memproses Pesanan...' : 'Buat Pesanan Sekarang'}</span>
          </button>
          <p className="text-[11px] text-slate-400 text-center">
            Total akhir divalidasi otomatis oleh server dan stok produk langsung dikunci untuk Anda.
          </p>
        </div>
      </form>
    </div>
  );
}
