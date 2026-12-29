'use client';

import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { slugify } from '@/lib/format';
import type { Category } from '@/types/database';

interface CategoryWithCount extends Category {
  productCount: number;
}

export default function AdminKategoriPage() {
  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();
    const [catRes, prodRes] = await Promise.all([
      supabase.from('categories').select('*').order('name'),
      supabase.from('products').select('id, category_id'),
    ]);

    const countMap = new Map<string, number>();
    for (const p of prodRes.data || []) {
      countMap.set(p.category_id, (countMap.get(p.category_id) || 0) + 1);
    }

    const list: CategoryWithCount[] = ((catRes.data as Category[]) || []).map((c) => ({
      ...c,
      productCount: countMap.get(c.id) || 0,
    }));

    setCategories(list);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const supabase = createClient();
      if (editingId) {
        const { error } = await supabase
          .from('categories')
          .update({
            name: name.trim(),
            description: description.trim() || null,
          })
          .eq('id', editingId);
        if (error) throw error;
        setMsg({ type: 'ok', text: 'Kategori berhasil diperbarui.' });
      } else {
        const { error } = await supabase.from('categories').insert({
          name: name.trim(),
          slug: slugify(name),
          description: description.trim() || null,
        });
        if (error) throw error;
        setMsg({ type: 'ok', text: 'Kategori baru berhasil ditambahkan.' });
      }
      setEditingId(null);
      setName('');
      setDescription('');
      await loadData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal menyimpan kategori.';
      setMsg({ type: 'err', text: message });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(cat: CategoryWithCount) {
    if (cat.productCount > 0) {
      setMsg({
        type: 'err',
        text: `Peringatan: Kategori "${cat.name}" masih berisi ${cat.productCount} produk. Pindahkan atau hapus produknya terlebih dahulu sebelum menghapus kategori.`,
      });
      return;
    }

    if (!confirm(`Hapus kategori "${cat.name}"?`)) return;
    const supabase = createClient();
    const { error } = await supabase.from('categories').delete().eq('id', cat.id);
    if (error) {
      setMsg({ type: 'err', text: error.message });
    } else {
      setMsg({ type: 'ok', text: 'Kategori berhasil dihapus.' });
      await loadData();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1F2937]">Kelola Kategori</h1>
        <p className="text-sm text-slate-500">
          Atur kategori produk pangan di toko Koperasi BNJ.
        </p>
      </div>

      {msg && (
        <div
          className={`p-3.5 rounded-xl text-sm flex items-start gap-2 border ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {msg.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-bnj p-5 space-y-3">
          <h2 className="text-lg font-bold text-[#1F2937]">Daftar Kategori</h2>

          {loading ? (
            <div className="py-8 text-center text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#4A90E2]" />
            </div>
          ) : (
            <div className="divide-y divide-blue-50">
              {categories.map((cat) => (
                <div key={cat.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-[#1F2937]">{cat.name}</h3>
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-[#EAF4FF] text-[#2F6FD0]">
                        {cat.productCount} Produk
                      </span>
                    </div>
                    {cat.description && (
                      <p className="text-xs text-slate-500 mt-0.5">{cat.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(cat.id);
                        setName(cat.name);
                        setDescription(cat.description || '');
                      }}
                      className="p-2 rounded-lg text-[#2F6FD0] hover:bg-[#EAF4FF] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(cat)}
                      className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="card-bnj p-5 space-y-4 h-fit">
          <h2 className="text-lg font-bold text-[#1F2937]">
            {editingId ? 'Edit Kategori' : 'Tambah Kategori'}
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Nama Kategori
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Minyak & Gula"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Deskripsi (Opsional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="flex gap-2">
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setName('');
                  setDescription('');
                }}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold cursor-pointer"
              >
                Batal
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              {editingId ? 'Simpan' : 'Tambah'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
