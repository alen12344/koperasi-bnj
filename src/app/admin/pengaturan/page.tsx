'use client';

import { useEffect, useState } from 'react';
import { Save, Loader2, CheckCircle2, AlertCircle, MapPin, Search } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { searchAddressSuggestions, type GeocodeSuggestion } from '@/lib/shipping';
import type { StoreSettings } from '@/types/database';

export default function AdminPengaturanPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [storeName, setStoreName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [adminWhatsapp, setAdminWhatsapp] = useState('');
  const [shippingFee, setShippingFee] = useState('10000');
  const [shippingPerKm, setShippingPerKm] = useState('3000');
  const [shippingMinFee, setShippingMinFee] = useState('5000');
  const [storeAddress, setStoreAddress] = useState('');
  const [storeLat, setStoreLat] = useState('-6.2088');
  const [storeLng, setStoreLng] = useState('106.8456');
  const [searchingAddr, setSearchingAddr] = useState(false);
  const [suggestions, setSuggestions] = useState<GeocodeSuggestion[]>([]);

  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [waTemplateAdmin, setWaTemplateAdmin] = useState('');
  const [waTemplateCustomer, setWaTemplateCustomer] = useState('');

  useEffect(() => {
    async function load() {
      const supabase = createClient();
      const { data } = await supabase.from('settings').select('*').eq('id', 1).single();
      if (data) {
        const s = data as StoreSettings;
        setStoreName(s.store_name);
        setLogoUrl(s.logo_url || '');
        setAdminWhatsapp(s.admin_whatsapp);
        setShippingFee(String(s.shipping_fee));
        setShippingPerKm(String(s.shipping_per_km ?? 3000));
        setShippingMinFee(String(s.shipping_min_fee ?? 5000));
        setStoreAddress(s.store_address || '');
        setStoreLat(String(s.store_lat ?? -6.2088));
        setStoreLng(String(s.store_lng ?? 106.8456));
        setLowStockThreshold(String(s.low_stock_threshold));
        setWaTemplateAdmin(s.wa_template_admin);
        setWaTemplateCustomer(s.wa_template_customer);
      }
      setLoading(false);
    }
    load();
  }, []);

  async function handleSearchStoreAddress() {
    if (!storeAddress.trim()) return;
    setSearchingAddr(true);
    try {
      const res = await searchAddressSuggestions(storeAddress);
      setSuggestions(res);
    } finally {
      setSearchingAddr(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from('settings')
        .update({
          store_name: storeName.trim(),
          logo_url: logoUrl.trim() || null,
          admin_whatsapp: adminWhatsapp.trim(),
          shipping_fee: Math.max(0, parseInt(shippingFee, 10) || 0),
          shipping_per_km: Math.max(0, parseInt(shippingPerKm, 10) || 0),
          shipping_min_fee: Math.max(0, parseInt(shippingMinFee, 10) || 0),
          store_address: storeAddress.trim() || null,
          store_lat: parseFloat(storeLat) || null,
          store_lng: parseFloat(storeLng) || null,
          low_stock_threshold: Math.max(0, parseInt(lowStockThreshold, 10) || 0),
          wa_template_admin: waTemplateAdmin,
          wa_template_customer: waTemplateCustomer,
        })
        .eq('id', 1);

      if (error) {
        setMsg({ type: 'err', text: error.message });
      } else {
        setMsg({ type: 'ok', text: 'Pengaturan toko, ongkir per km, dan WhatsApp berhasil disimpan.' });
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-slate-500">
        <Loader2 className="w-7 h-7 animate-spin mx-auto text-[#4A90E2] mb-2" />
        Memuat pengaturan...
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1F2937]">Pengaturan Toko, Ongkir &amp; WhatsApp</h1>
        <p className="text-sm text-slate-500">
          Atur identitas toko, lokasi koperasi &amp; tarif ongkir per km, batas stok menipis, serta template WhatsApp.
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

      <form onSubmit={handleSave} className="card-bnj p-6 space-y-5 text-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Nama Toko / Koperasi</label>
            <input
              type="text"
              required
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Nomor WhatsApp Admin (628...)
            </label>
            <input
              type="text"
              required
              value={adminWhatsapp}
              onChange={(e) => setAdminWhatsapp(e.target.value)}
              placeholder="6281234567890"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Batas Stok Menipis</label>
            <input
              type="number"
              min="0"
              required
              value={lowStockThreshold}
              onChange={(e) => setLowStockThreshold(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">URL Logo (Opsional)</label>
            <input
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="Kosongkan untuk pakai logo Koperasi default"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
          </div>
        </div>

        {/* Pengaturan Lokasi Toko & Ongkir per KM */}
        <div className="p-4 rounded-2xl bg-[#EAF4FF]/60 border border-blue-100 space-y-4">
          <div className="flex items-center gap-2 font-bold text-[#1F2937]">
            <MapPin className="w-4 h-4 text-[#2F6FD0]" />
            <span>Lokasi Toko &amp; Tarif Ongkos Kirim Otomatis (per KM)</span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Alamat Toko / Titik Asal Pengiriman
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={storeAddress}
                onChange={(e) => setStoreAddress(e.target.value)}
                placeholder="Contoh: Pasar Minggu, Jakarta Selatan"
                className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
              <button
                type="button"
                onClick={handleSearchStoreAddress}
                disabled={searchingAddr}
                className="px-4 py-2 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {searchingAddr ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                Cari Titik
              </button>
            </div>
            {suggestions.length > 0 && (
              <div className="mt-2 bg-white rounded-xl border border-blue-100 divide-y divide-blue-50 max-h-40 overflow-y-auto">
                {suggestions.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setStoreAddress(s.display_name);
                      setStoreLat(String(s.lat));
                      setStoreLng(String(s.lon));
                      setSuggestions([]);
                    }}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 cursor-pointer"
                  >
                    {s.display_name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Latitude Toko</label>
              <input
                type="text"
                value={storeLat}
                onChange={(e) => setStoreLat(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Longitude Toko</label>
              <input
                type="text"
                value={storeLng}
                onChange={(e) => setStoreLng(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Tarif per KM (Rp)
              </label>
              <input
                type="number"
                min="0"
                required
                value={shippingPerKm}
                onChange={(e) => setShippingPerKm(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Ongkir Minimum (Rp)
              </label>
              <input
                type="number"
                min="0"
                required
                value={shippingMinFee}
                onChange={(e) => setShippingMinFee(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Ongkir Default (Jika non-GPS)
              </label>
              <input
                type="number"
                min="0"
                required
                value={shippingFee}
                onChange={(e) => setShippingFee(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Template WhatsApp 1: Konfirmasi Pembayaran ke Admin
          </label>
          <p className="text-xs text-slate-400 mb-1.5">
            Placeholder: <code>{'{invoice}'}</code>, <code>{'{nama}'}</code>,{' '}
            <code>{'{total}'}</code>, <code>{'{metode}'}</code>, <code>{'{link_bukti}'}</code>
          </p>
          <textarea
            rows={4}
            required
            value={waTemplateAdmin}
            onChange={(e) => setWaTemplateAdmin(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-xs"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Template WhatsApp 2: Update Status / Resi ke Pelanggan
          </label>
          <p className="text-xs text-slate-400 mb-1.5">
            Placeholder: <code>{'{nama}'}</code>, <code>{'{invoice}'}</code>,{' '}
            <code>{'{status}'}</code>, <code>{'{resi}'}</code>, <code>{'{link_invoice}'}</code>
          </p>
          <textarea
            rows={4}
            required
            value={waTemplateCustomer}
            onChange={(e) => setWaTemplateCustomer(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-xs"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-3 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Simpan Pengaturan
        </button>
      </form>
    </div>
  );
}
