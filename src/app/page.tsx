import Link from 'next/link';
import {
  Search,
  ArrowRight,
  ShoppingBag,
  Wheat,
  Fish,
  Flame,
  Package,
  ShieldCheck,
  Truck,
  Sparkles,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { ProductCard } from '@/components/ProductCard';
import type { Category, Product } from '@/types/database';

export const dynamic = 'force-dynamic';

const CATEGORY_STYLES: Record<
  string,
  { icon: React.ReactNode; bg: string; border: string }
> = {
  beras: {
    icon: <Wheat className="w-6 h-6 text-amber-600" />,
    bg: 'bg-amber-50',
    border: 'hover:border-amber-300',
  },
  'bahan-pangan-basah': {
    icon: <Fish className="w-6 h-6 text-sky-600" />,
    bg: 'bg-sky-50',
    border: 'hover:border-sky-300',
  },
  'bumbu-dapur': {
    icon: <Flame className="w-6 h-6 text-rose-500" />,
    bg: 'bg-rose-50',
    border: 'hover:border-rose-300',
  },
  'bahan-kering': {
    icon: <Package className="w-6 h-6 text-emerald-600" />,
    bg: 'bg-emerald-50',
    border: 'hover:border-emerald-300',
  },
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ pesan?: string }>;
}) {
  const params = await searchParams;
  const envConfigured =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  let categories: Category[] = [];
  let products: Product[] = [];
  let lowStockThreshold = 5;

  if (envConfigured) {
    try {
      const supabase = await createClient();
      const [catRes, prodRes, setRes] = await Promise.all([
        supabase.from('categories').select('*').order('name'),
        supabase
          .from('products')
          .select('*, category:categories(*), variants:product_variants(*)')
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(8),
        supabase.from('settings').select('low_stock_threshold').eq('id', 1).maybeSingle(),
      ]);
      categories = (catRes.data as Category[]) || [];
      products = (prodRes.data as Product[]) || [];
      if (setRes.data?.low_stock_threshold !== undefined) {
        lowStockThreshold = setRes.data.low_stock_threshold;
      }
    } catch {
      // Abaikan jika tabel belum dimigrasi
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 sm:py-8 space-y-10">
      {params.pesan === 'akses-ditolak' && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
          Anda tidak memiliki hak akses Admin untuk membuka halaman tersebut.
        </div>
      )}

      {/* Banner Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#4A90E2] via-[#3B7FD4] to-[#2459B0] text-white p-6 sm:p-10 shadow-xl">
        {/* Aksen dekoratif lembut */}
        <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-20 -left-12 w-56 h-56 rounded-full bg-emerald-300/15 blur-2xl pointer-events-none" />

        <div className="relative max-w-2xl space-y-4">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/20 backdrop-blur text-xs font-semibold tracking-wide border border-white/20">
            <Sparkles className="w-3.5 h-3.5 text-amber-200" />
            KOPERASI BUMI NUSANTARA JAYA
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight">
            Belanja Kebutuhan Pangan Harian Lebih Segar, Hemat &amp; Mudah
          </h1>
          <p className="text-blue-100 text-sm sm:text-base leading-relaxed">
            Beras pulen, ikan &amp; daging segar, bumbu dapur, hingga bahan kering pilihan dari
            Koperasi BNJ. Pesan langsung dari HP, antar ke rumah atau ambil di tempat.
          </p>

          {/* Form Pencarian */}
          <form action="/katalog" method="GET" className="pt-2 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute left-4 top-3.5" />
              <input
                type="text"
                name="q"
                placeholder="Cari beras, ikan lele, bawang merah, kecap..."
                className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-white text-[#1F2937] placeholder:text-slate-400 text-sm sm:text-base shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-300"
              />
            </div>
            <button
              type="submit"
              className="px-7 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.99] text-white font-bold text-sm sm:text-base transition shadow-md cursor-pointer shrink-0"
            >
              Cari Produk
            </button>
          </form>
        </div>
      </section>

      {/* Keunggulan Singkat (User Friendly Trust Badges) */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="card-bnj p-4 flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#2F6FD0] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-[#1F2937]">Kualitas Terjamin</h3>
            <p className="text-xs text-slate-500">Bahan pangan segar &amp; pilihan anggota koperasi</p>
          </div>
        </div>
        <div className="card-bnj p-4 flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-[#1F2937]">Antar atau Ambil Sendiri</h3>
            <p className="text-xs text-slate-500">Fleksibel dikirim kurir atau ambil di toko</p>
          </div>
        </div>
        <div className="card-bnj p-4 flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-[#1F2937]">Harga Koperasi Bersahabat</h3>
            <p className="text-xs text-slate-500">Transparan, hemat, dan nota invoice otomatis</p>
          </div>
        </div>
      </section>

      {/* Kategori */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold text-[#1F2937]">Kategori Kebutuhan Pangan</h2>
            <p className="text-xs text-slate-500">Pilih kategori untuk belanja lebih cepat</p>
          </div>
          <Link
            href="/katalog"
            className="text-sm font-semibold text-[#2F6FD0] hover:underline inline-flex items-center gap-1"
          >
            Semua Produk <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {categories.length === 0 ? (
          <div className="card-bnj p-6 text-center text-sm text-slate-500">
            Kategori belum tersedia.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
            {categories.map((cat) => {
              const style = CATEGORY_STYLES[cat.slug] || {
                icon: <ShoppingBag className="w-6 h-6 text-[#2F6FD0]" />,
                bg: 'bg-[#EAF4FF]',
                border: 'hover:border-[#4A90E2]',
              };
              return (
                <Link
                  key={cat.id}
                  href={`/katalog?kategori=${cat.slug}`}
                  className={`card-bnj p-4 sm:p-5 flex items-center gap-3.5 transition hover:-translate-y-0.5 ${style.border}`}
                >
                  <div
                    className={`w-12 h-12 rounded-2xl ${style.bg} flex items-center justify-center shrink-0`}
                  >
                    {style.icon}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm sm:text-base text-[#1F2937] truncate">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-slate-500 line-clamp-1">
                      {cat.description || 'Lihat produk'}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Produk Terbaru */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold text-[#1F2937]">Produk Terbaru</h2>
            <p className="text-xs text-slate-500">Klik produk untuk melihat detail &amp; varian</p>
          </div>
          <Link
            href="/katalog"
            className="text-sm font-semibold text-[#2F6FD0] hover:underline inline-flex items-center gap-1"
          >
            Lihat Katalog <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {products.length === 0 ? (
          <div className="card-bnj p-10 text-center text-slate-500">
            <ShoppingBag className="w-10 h-10 mx-auto text-blue-300 mb-2" />
            <p className="font-medium">Belum ada produk yang ditampilkan.</p>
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
      </section>

      {/* Banner Ajakan Katalog */}
      <section className="rounded-3xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md">
        <div className="space-y-1 text-center sm:text-left">
          <h2 className="text-lg sm:text-xl font-extrabold">
            Butuh Beras, Ikan, atau Bumbu Dapur Lainnya?
          </h2>
          <p className="text-emerald-50 text-sm">
            Jelajahi seluruh 18+ kebutuhan pangan pokok kami dengan harga transparan.
          </p>
        </div>
        <Link
          href="/katalog"
          className="px-6 py-3 rounded-2xl bg-white text-emerald-700 hover:bg-emerald-50 font-bold text-sm inline-flex items-center gap-2 shrink-0 shadow-xs transition"
        >
          Buka Katalog Lengkap <ArrowRight className="w-4 h-4" />
        </Link>
      </section>
    </div>
  );
}
