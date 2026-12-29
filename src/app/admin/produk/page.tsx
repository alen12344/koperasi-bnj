'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Package,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatRupiah, slugify } from '@/lib/format';
import type { Category, Product } from '@/types/database';

export default function AdminProdukPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Modal Tambah/Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [unit, setUnit] = useState('kg');
  const [sellPrice, setSellPrice] = useState('0');
  const [costPrice, setCostPrice] = useState('0');
  const [stock, setStock] = useState('0');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const [prodRes, catRes] = await Promise.all([
      supabase
        .from('products')
        .select('*, category:categories(*), variants:product_variants(*)')
        .order('name'),
      supabase.from('categories').select('*').order('name'),
    ]);
    setProducts((prodRes.data as Product[]) || []);
    const cats = (catRes.data as Category[]) || [];
    setCategories(cats);
    if (cats.length > 0 && !categoryId) {
      setCategoryId(cats[0].id);
    }
    setLoading(false);
  }, [categoryId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openAddModal() {
    setEditingId(null);
    setName('');
    setCategoryId(categories[0]?.id || '');
    setUnit('kg');
    setSellPrice('0');
    setCostPrice('0');
    setStock('10');
    setDescription('');
    setImageUrl('');
    setImageFile(null);
    setIsActive(true);
    setModalOpen(true);
  }

  function openEditModal(p: Product) {
    setEditingId(p.id);
    setName(p.name);
    setCategoryId(p.category_id);
    setUnit(p.unit);
    setSellPrice(String(p.sell_price));
    setCostPrice(String(p.cost_price));
    setStock(String(p.stock));
    setDescription(p.description || '');
    setImageUrl(p.image_url || '');
    setImageFile(null);
    setIsActive(p.is_active);
    setModalOpen(true);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);

    try {
      const supabase = createClient();
      let finalImageUrl = imageUrl.trim() || null;

      if (imageFile) {
        const ext = imageFile.name.split('.').pop() || 'jpg';
        const path = `products/${Date.now()}-${slugify(name)}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from('product-images')
          .upload(path, imageFile, { upsert: true });

        if (upErr) {
          setMsg({ type: 'err', text: 'Gagal mengunggah foto: ' + upErr.message });
          setSaving(false);
          return;
        }
        const { data: pub } = supabase.storage.from('product-images').getPublicUrl(path);
        finalImageUrl = pub.publicUrl;
      }

      const payload = {
        name: name.trim(),
        slug: editingId ? undefined : `${slugify(name)}-${Date.now().toString().slice(-4)}`,
        category_id: categoryId,
        unit: unit.trim() || 'kg',
        sell_price: Math.max(0, parseInt(sellPrice, 10) || 0),
        cost_price: Math.max(0, parseInt(costPrice, 10) || 0),
        stock: Math.max(0, parseInt(stock, 10) || 0),
        description: description.trim() || null,
        image_url: finalImageUrl,
        is_active: isActive,
      };

      if (editingId) {
        const { slug: _ignored, ...updateData } = payload;
        void _ignored;
        const { error } = await supabase.from('products').update(updateData).eq('id', editingId);
        if (error) throw error;
        setMsg({ type: 'ok', text: 'Produk berhasil diperbarui.' });
      } else {
        const { error } = await supabase.from('products').insert(payload);
        if (error) throw error;
        setMsg({ type: 'ok', text: 'Produk baru berhasil ditambahkan.' });
      }

      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal menyimpan produk.';
      setMsg({ type: 'err', text: message });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(p: Product) {
    if (!confirm(`Hapus produk "${p.name}"? Jika sudah pernah dibeli, sebaiknya nonaktifkan saja.`)) {
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.from('products').delete().eq('id', p.id);
    if (error) {
      setMsg({
        type: 'err',
        text: 'Produk tidak bisa dihapus karena sudah ada di riwayat pesanan. Anda bisa menonaktifkannya lewat menu Edit.',
      });
    } else {
      setMsg({ type: 'ok', text: 'Produk berhasil dihapus.' });
      await loadData();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2937]">Kelola Produk</h1>
          <p className="text-sm text-slate-500">
            Atur harga jual, HPP (modal), stok, foto, dan status aktif produk Koperasi BNJ.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="px-4 py-2.5 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white text-sm font-bold inline-flex items-center gap-2 shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Tambah Produk
        </button>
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

      <div className="card-bnj overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin mx-auto text-[#4A90E2] mb-2" />
            Memuat produk...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-blue-50/70 border-b border-blue-100 text-xs uppercase text-slate-500">
                  <th className="py-3 px-4">Produk</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4 text-right">Harga Jual</th>
                  <th className="py-3 px-4 text-right">HPP (Modal)</th>
                  <th className="py-3 px-4 text-center">Stok</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-50">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-blue-50/30">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-blue-50 overflow-hidden shrink-0 flex items-center justify-center">
                          {p.image_url ? (
                            <img
                              src={p.image_url}
                              alt={p.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Package className="w-5 h-5 text-blue-300" />
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-[#1F2937]">{p.name}</p>
                          <p className="text-xs text-slate-400">Satuan: {p.unit}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{p.category?.name || '-'}</td>
                    <td className="py-3 px-4 text-right font-bold text-[#2F6FD0]">
                      {formatRupiah(p.sell_price)}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-600">
                      {formatRupiah(p.cost_price)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          p.stock === 0
                            ? 'bg-rose-100 text-rose-700'
                            : p.stock <= 5
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {p.stock} {p.unit}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          p.is_active
                            ? 'bg-blue-100 text-[#2F6FD0]'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {p.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="p-2 rounded-lg text-[#2F6FD0] hover:bg-[#EAF4FF] cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                          title="Hapus"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah / Edit Produk */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl my-8">
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-bold text-[#1F2937]">
                {editingId ? 'Edit Produk' : 'Tambah Produk Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3.5 text-sm">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Produk</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kategori</label>
                  <select
                    required
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Satuan</label>
                  <input
                    type="text"
                    required
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="kg / ekor / pack / botol"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Harga Jual (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={sellPrice}
                    onChange={(e) => setSellPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">HPP / Modal (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Stok</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Unggah Foto Produk (Opsional)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  className="w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#EAF4FF] file:text-[#2F6FD0] file:font-semibold"
                />
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span className="font-medium text-slate-700">Produk Aktif (tampil di toko)</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Simpan Produk
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
