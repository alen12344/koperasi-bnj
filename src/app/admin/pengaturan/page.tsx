'use client';

import { useEffect, useState } from 'react';
import { Save, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { StoreSettings } from '@/types/database';

export default function AdminPengaturanPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [storeName, setStoreName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [adminWhatsapp, setAdminWhatsapp] = useState('');
  const [shippingFee, setShippingFee] = useState('10000');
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
        setLowStockThreshold(String(s.low_stock_threshold));
        setWaTemplateAdmin(s.wa_template_admin);
        setWaTemplateCustomer(s.wa_template_customer);
      }
      setLoading(false);
    }
    load();
  }, []);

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
          low_stock_threshold: Math.max(0, parseInt(lowStockThreshold, 10) || 0),
          wa_template_admin: waTemplateAdmin,
          wa_template_customer: waTemplateCustomer,
        })
        .eq('id', 1);

      if (error) {
        setMsg({ type: 'err', text: error.message });
      } else {
        setMsg({ type: 'ok', text: 'Pengaturan toko berhasil disimpan.' });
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
        <h1 className="text-2xl font-bold text-[#1F2937]">Pengaturan Toko &amp; WhatsApp</h1>
        <p className="text-sm text-slate-500">
          Atur identitas toko, ongkos kirim, batas stok menipis, dan template pesan WhatsApp.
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Ongkos Kirim Kurir (Rp)</label>
            <input
              type="number"
              min="0"
              required
              value={shippingFee}
              onChange={(e) => setShippingFee(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
          </div>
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
              placeholder="https://..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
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
            rows={5}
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
            rows={5}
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
