import Link from 'next/link';
import { Search, PackageX } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { ProductCard } from '@/components/ProductCard';
import type { Category, Product } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function KatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; kategori?: string }>;
}) {
  const params = await searchParams;
  const query = (params.q || '').trim();
  const categorySlug = (params.kategori || '').trim();

  const supabase = await createClient();

  const [catRes, setRes] = await Promise.all([
    supabase.from('categories').select('*').order('name'),
    supabase.from('settings').select('low_stock_threshold').eq('id', 1).maybeSingle(),
  ]);

  const categories = (catRes.data as Category[]) || [];
  const lowStockThreshold = setRes.data?.low_stock_threshold ?? 5;

  let productQuery = supabase
    .from('products')
    .select('*, category:categories(*), variants:product_variants(*)')
    .eq('is_active', true)
    .order('name');

  if (query) {
    productQuery = productQuery.ilike('name', `%${query}%`);
  }

  if (categorySlug) {
    const matchedCategory = categories.find((c) => c.slug === categorySlug);
    if (matchedCategory) {
      productQuery = productQuery.eq('category_id', matchedCategory.id);
    }
  }

  const { data: productsData } = await productQuery;
  const products = (productsData as Product[]) || [];

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1F2937]">Katalog Kebutuhan Pangan</h1>
          <p className="text-sm text-slate-500">
            Menampilkan {products.length} produk tersedia di Koperasi BNJ
          </p>
        </div>

        <form action="/katalog" method="GET" className="flex gap-2 w-full md:w-96">
          {categorySlug && <input type="hidden" name="kategori" value={categorySlug} />}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              name="q"
              defaultValue={query}
              placeholder="Cari nama produk..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-blue-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#4A90E2]"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[#4A90E2] hover:bg-[#2F6FD0] text-white text-sm font-semibold cursor-pointer"
          >
            Cari
          </button>
        </form>
      </div>

      {/* Filter Kategori */}
      <div className="flex flex-wrap gap-2">
        <Link
          href={query ? `/katalog?q=${encodeURIComponent(query)}` : '/katalog'}
          className={`px-4 py-2 rounded-full text-sm font-semibold transition ${
            !categorySlug
              ? 'bg-[#2F6FD0] text-white shadow-xs'
              : 'bg-white text-slate-700 border border-blue-100 hover:bg-blue-50'
          }`}
        >
          Semua Kategori
        </Link>
        {categories.map((cat) => {
          const href = query
            ? `/katalog?kategori=${cat.slug}&q=${encodeURIComponent(query)}`
            : `/katalog?kategori=${cat.slug}`;
          const active = categorySlug === cat.slug;
          return (
            <Link
              key={cat.id}
              href={href}
              className={`px-4 py-2 rounded-full text-sm font-semibold transition ${
                active
                  ? 'bg-[#2F6FD0] text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-blue-100 hover:bg-blue-50'
              }`}
            >
              {cat.name}
            </Link>
          );
        })}
      </div>

      {/* Daftar Produk */}
      {products.length === 0 ? (
        <div className="card-bnj p-12 text-center space-y-3">
          <PackageX className="w-12 h-12 mx-auto text-blue-300" />
          <h2 className="text-lg font-bold text-[#1F2937]">Produk Tidak Ditemukan</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Maaf, tidak ada produk yang sesuai dengan pencarian atau kategori yang dipilih.
          </p>
          <Link
            href="/katalog"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#4A90E2] text-white text-sm font-semibold"
          >
            Reset Filter
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              lowStockThreshold={lowStockThreshold}
            />
          ))}
        </div>
      )}
    </div>
  );
}
