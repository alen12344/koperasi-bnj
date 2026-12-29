import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { ProductDetailClient } from '@/components/ProductDetailClient';
import type { Product } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data } = await supabase
    .from('products')
    .select('*, category:categories(*), variants:product_variants(*)')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle();

  if (!data) {
    notFound();
  }

  const product = data as Product;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <Link
        href="/katalog"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2F6FD0] hover:underline"
      >
        <ArrowLeft className="w-4 h-4" />
        Kembali ke Katalog
      </Link>

      <ProductDetailClient product={product} />
    </div>
  );
}
