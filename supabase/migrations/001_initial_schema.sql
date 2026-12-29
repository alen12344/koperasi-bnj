-- ============================================================================
-- KOPERASI BNJ (Bumi Nusantara Jaya)
-- Skema Database Lengkap, RLS, Fungsi RPC Stok Transaksional, Storage & Seed
-- Jalankan file ini di Supabase SQL Editor
-- ============================================================================

-- Aktifkan ekstensi UUID jika belum aktif
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TABEL UTAMA
-- ============================================================================

-- Tabel profil pengguna (terhubung dengan auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  username TEXT UNIQUE,
  email TEXT NOT NULL,
  whatsapp TEXT,
  address TEXT,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabel kategori produk
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabel produk
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  image_url TEXT,
  unit TEXT NOT NULL DEFAULT 'kg',
  sell_price INTEGER NOT NULL CHECK (sell_price >= 0),
  cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabel varian/satuan produk (misalnya per kg, per pack, per karung)
CREATE TABLE IF NOT EXISTS public.product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  unit_label TEXT NOT NULL,
  stock_multiplier INTEGER NOT NULL DEFAULT 1 CHECK (stock_multiplier >= 1),
  sell_price INTEGER NOT NULL CHECK (sell_price >= 0),
  cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabel metode pembayaran
CREATE TABLE IF NOT EXISTS public.payment_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('bank_transfer', 'qris', 'cod')),
  account_number TEXT,
  account_name TEXT,
  qris_image_url TEXT,
  instructions TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabel pengaturan toko (singleton id = 1)
CREATE TABLE IF NOT EXISTS public.settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name TEXT NOT NULL DEFAULT 'Koperasi BNJ (Bumi Nusantara Jaya)',
  logo_url TEXT,
  admin_whatsapp TEXT NOT NULL DEFAULT '6281234567890',
  shipping_fee INTEGER NOT NULL DEFAULT 10000 CHECK (shipping_fee >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  wa_template_admin TEXT NOT NULL DEFAULT E'Halo Admin Koperasi BNJ, saya ingin konfirmasi pembayaran:\n\nNo. Invoice: {invoice}\nNama: {nama}\nTotal: {total}\nMetode: {metode}\nBukti Bayar: {link_bukti}\n\nMohon segera diverifikasi. Terima kasih.',
  wa_template_customer TEXT NOT NULL DEFAULT E'Halo {nama}, terima kasih telah berbelanja di Koperasi BNJ!\n\nPembayaran untuk invoice {invoice} telah kami terima dan pesanan sedang diproses.\nStatus: {status}\nKurir/Resi: {resi}\nLihat Invoice: {link_invoice}\n\nTerima kasih.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabel pesanan
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  customer_name TEXT NOT NULL,
  customer_whatsapp TEXT NOT NULL,
  shipping_address TEXT NOT NULL,
  delivery_method TEXT NOT NULL CHECK (delivery_method IN ('courier', 'pickup')),
  shipping_fee INTEGER NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
  subtotal INTEGER NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  total_amount INTEGER NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  total_cost INTEGER NOT NULL DEFAULT 0 CHECK (total_cost >= 0),
  payment_method_id UUID REFERENCES public.payment_methods(id) ON DELETE SET NULL,
  payment_method_name TEXT NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'pending_verification', 'paid', 'cancelled')),
  order_status TEXT NOT NULL DEFAULT 'awaiting_payment' CHECK (order_status IN ('awaiting_payment', 'processing', 'packed', 'shipped', 'completed', 'cancelled')),
  courier_name TEXT,
  tracking_number TEXT,
  notes TEXT,
  stock_restored BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabel item pesanan
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  variant_name TEXT,
  unit TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  stock_multiplier INTEGER NOT NULL DEFAULT 1 CHECK (stock_multiplier >= 1),
  sell_price INTEGER NOT NULL CHECK (sell_price >= 0),
  cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  subtotal INTEGER NOT NULL CHECK (subtotal >= 0)
);

-- Tabel pembayaran & bukti transfer
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  proof_image_url TEXT NOT NULL,
  sender_name TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  verified_by UUID REFERENCES public.profiles(id),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabel biaya operasional (untuk perhitungan laba bersih di Laporan Keuangan)
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Operasional',
  amount INTEGER NOT NULL CHECK (amount >= 0),
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indeks untuk performa query
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_active ON public.products(is_active);
CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(order_status);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON public.orders(payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_order ON public.payments(order_id);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON public.expenses(expense_date DESC);

-- ============================================================================
-- 2. FUNGSI HELPER & TRIGGER
-- ============================================================================

-- Fungsi cek apakah pengguna saat ini adalah admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Fungsi trigger untuk membuat profil otomatis saat user mendaftar via Auth / Google
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_username TEXT;
  v_whatsapp TEXT;
BEGIN
  v_full_name := COALESCE(
    NEW.raw_user_meta_data ->> 'full_name',
    NEW.raw_user_meta_data ->> 'name',
    split_part(NEW.email, '@', 1)
  );
  v_username := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'username'), '');
  v_whatsapp := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'whatsapp'), '');

  INSERT INTO public.profiles (id, full_name, username, email, whatsapp, role)
  VALUES (
    NEW.id,
    v_full_name,
    v_username,
    NEW.email,
    v_whatsapp,
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Trigger updated_at otomatis
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 3. FUNGSI TRANSAKSIONAL STOK & PESANAN (ROW LOCKING)
-- ============================================================================

-- Sequence untuk nomor invoice harian
CREATE SEQUENCE IF NOT EXISTS public.invoice_seq START 1;

CREATE OR REPLACE FUNCTION public.generate_invoice_number()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  v_date TEXT;
  v_seq BIGINT;
BEGIN
  v_date := TO_CHAR(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD');
  v_seq := nextval('public.invoice_seq');
  RETURN 'INV-' || v_date || '-' || LPAD(v_seq::TEXT, 4, '0');
END;
$$;

-- RPC: Buat pesanan sekaligus kurangi stok secara atomik dengan row locking
-- Parameter p_items berupa JSONB array:
-- [{"product_id": "uuid", "variant_id": "uuid|null", "quantity": 2}, ...]
CREATE OR REPLACE FUNCTION public.create_order_with_stock(
  p_customer_name TEXT,
  p_customer_whatsapp TEXT,
  p_shipping_address TEXT,
  p_delivery_method TEXT,
  p_payment_method_id UUID,
  p_notes TEXT,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_item JSONB;
  v_product RECORD;
  v_variant RECORD;
  v_payment RECORD;
  v_settings RECORD;
  v_order_id UUID;
  v_invoice TEXT;
  v_subtotal INTEGER := 0;
  v_total_cost INTEGER := 0;
  v_shipping_fee INTEGER := 0;
  v_total_amount INTEGER := 0;
  v_qty INTEGER;
  v_multiplier INTEGER;
  v_needed_stock INTEGER;
  v_unit_sell INTEGER;
  v_unit_cost INTEGER;
  v_unit_label TEXT;
  v_variant_name TEXT;
  v_item_subtotal INTEGER;
BEGIN
  -- 1. Pastikan pengguna sudah login
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Anda harus login terlebih dahulu untuk membuat pesanan.';
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Keranjang belanja tidak boleh kosong.';
  END IF;

  IF p_delivery_method NOT IN ('courier', 'pickup') THEN
    RAISE EXCEPTION 'Metode pengiriman tidak valid.';
  END IF;

  -- 2. Ambil pengaturan toko & metode pembayaran dari server
  SELECT * INTO v_settings FROM public.settings WHERE id = 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pengaturan toko belum dikonfigurasi.';
  END IF;

  SELECT * INTO v_payment
  FROM public.payment_methods
  WHERE id = p_payment_method_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Metode pembayaran tidak tersedia atau tidak aktif.';
  END IF;

  IF p_delivery_method = 'courier' THEN
    v_shipping_fee := v_settings.shipping_fee;
  ELSE
    v_shipping_fee := 0;
  END IF;

  v_invoice := public.generate_invoice_number();

  -- 3. Buat record order sementara (akan diupdate totalnya setelah loop item)
  INSERT INTO public.orders (
    invoice_number,
    user_id,
    customer_name,
    customer_whatsapp,
    shipping_address,
    delivery_method,
    shipping_fee,
    subtotal,
    total_amount,
    total_cost,
    payment_method_id,
    payment_method_name,
    payment_status,
    order_status,
    notes
  )
  VALUES (
    v_invoice,
    v_user_id,
    TRIM(p_customer_name),
    TRIM(p_customer_whatsapp),
    TRIM(p_shipping_address),
    p_delivery_method,
    v_shipping_fee,
    0,
    0,
    0,
    v_payment.id,
    v_payment.name,
    'unpaid',
    'awaiting_payment',
    NULLIF(TRIM(COALESCE(p_notes, '')), '')
  )
  RETURNING id INTO v_order_id;

  -- 4. Kunci baris produk secara berurutan (ORDER BY product_id) untuk mencegah deadlock
  FOR v_item IN
    SELECT value FROM jsonb_array_elements(p_items)
    ORDER BY (value ->> 'product_id')
  LOOP
    v_qty := (v_item ->> 'quantity')::INTEGER;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Jumlah produk harus lebih dari 0.';
    END IF;

    -- Row lock produk
    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item ->> 'product_id')::UUID
    FOR UPDATE;

    IF NOT FOUND OR v_product.is_active = FALSE THEN
      RAISE EXCEPTION 'Produk tidak ditemukan atau sedang tidak aktif.';
    END IF;

    v_multiplier := 1;
    v_unit_sell := v_product.sell_price;
    v_unit_cost := v_product.cost_price;
    v_unit_label := v_product.unit;
    v_variant_name := NULL;

    -- Jika ada varian yang dipilih
    IF (v_item ->> 'variant_id') IS NOT NULL AND (v_item ->> 'variant_id') <> '' THEN
      SELECT * INTO v_variant
      FROM public.product_variants
      WHERE id = (v_item ->> 'variant_id')::UUID
        AND product_id = v_product.id
        AND is_active = TRUE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Varian produk untuk % tidak tersedia.', v_product.name;
      END IF;

      v_multiplier := v_variant.stock_multiplier;
      v_unit_sell := v_variant.sell_price;
      v_unit_cost := v_variant.cost_price;
      v_unit_label := v_variant.unit_label;
      v_variant_name := v_variant.name;
    END IF;

    v_needed_stock := v_qty * v_multiplier;

    -- Cek stok cukup (tidak boleh minus)
    IF v_product.stock < v_needed_stock THEN
      RAISE EXCEPTION 'Stok % tidak mencukupi (tersisa %, diminta %).', v_product.name, v_product.stock, v_needed_stock;
    END IF;

    -- Kurangi stok
    UPDATE public.products
    SET stock = stock - v_needed_stock
    WHERE id = v_product.id;

    v_item_subtotal := v_unit_sell * v_qty;
    v_subtotal := v_subtotal + v_item_subtotal;
    v_total_cost := v_total_cost + (v_unit_cost * v_qty);

    -- Simpan item pesanan
    INSERT INTO public.order_items (
      order_id,
      product_id,
      variant_id,
      product_name,
      variant_name,
      unit,
      quantity,
      stock_multiplier,
      sell_price,
      cost_price,
      subtotal
    )
    VALUES (
      v_order_id,
      v_product.id,
      CASE WHEN (v_item ->> 'variant_id') IS NOT NULL AND (v_item ->> 'variant_id') <> '' THEN (v_item ->> 'variant_id')::UUID ELSE NULL END,
      v_product.name,
      v_variant_name,
      v_unit_label,
      v_qty,
      v_multiplier,
      v_unit_sell,
      v_unit_cost,
      v_item_subtotal
    );
  END LOOP;

  -- 5. Hitung total akhir di server
  v_total_amount := v_subtotal + v_shipping_fee;

  UPDATE public.orders
  SET subtotal = v_subtotal,
      total_amount = v_total_amount,
      total_cost = v_total_cost
  WHERE id = v_order_id;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'invoice_number', v_invoice,
    'total_amount', v_total_amount
  );
END;
$$;

-- Trigger otomatis mengembalikan stok jika pesanan dibatalkan (baik oleh admin maupun user)
CREATE OR REPLACE FUNCTION public.handle_order_cancellation_restore_stock()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item RECORD;
BEGIN
  IF (NEW.order_status = 'cancelled' OR NEW.payment_status = 'cancelled')
     AND OLD.stock_restored = FALSE THEN
    FOR v_item IN
      SELECT product_id, quantity, stock_multiplier
      FROM public.order_items
      WHERE order_id = NEW.id
    LOOP
      UPDATE public.products
      SET stock = stock + (v_item.quantity * v_item.stock_multiplier)
      WHERE id = v_item.product_id;
    END LOOP;

    NEW.stock_restored := TRUE;
    NEW.order_status := 'cancelled';
    NEW.payment_status := 'cancelled';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_order_cancel_restore_stock ON public.orders;
CREATE TRIGGER trg_order_cancel_restore_stock
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_order_cancellation_restore_stock();

-- Trigger otomatis ubah payment_status menjadi pending_verification saat bukti bayar diunggah
CREATE OR REPLACE FUNCTION public.handle_payment_proof_uploaded()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.orders
  SET payment_status = 'pending_verification'
  WHERE id = NEW.order_id AND payment_status = 'unpaid';
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payment_proof_uploaded ON public.payments;
CREATE TRIGGER trg_payment_proof_uploaded
  AFTER INSERT ON public.payments
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_payment_proof_uploaded();

-- RPC untuk pelanggan membatalkan pesanannya sendiri selama masih unpaid
CREATE OR REPLACE FUNCTION public.cancel_my_order(p_order_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan.';
  END IF;

  IF v_order.user_id <> auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses untuk membatalkan pesanan ini.';
  END IF;

  IF v_order.order_status = 'cancelled' THEN
    RETURN;
  END IF;

  IF NOT public.is_admin() AND v_order.payment_status NOT IN ('unpaid') THEN
    RAISE EXCEPTION 'Pesanan yang sudah dibayar atau sedang diverifikasi tidak dapat dibatalkan sendiri. Hubungi admin.';
  END IF;

  UPDATE public.orders
  SET order_status = 'cancelled',
      payment_status = 'cancelled'
  WHERE id = p_order_id;
END;
$$;

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "Profil dapat dibaca pemilik atau admin"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Pemilik dapat memperbarui profilnya sendiri (kecuali role)"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (
    public.is_admin() OR (auth.uid() = id AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()))
  );

-- CATEGORIES (Publik bisa baca, hanya admin bisa ubah)
CREATE POLICY "Kategori dapat dibaca semua orang"
  ON public.categories FOR SELECT USING (TRUE);

CREATE POLICY "Hanya admin kelola kategori"
  ON public.categories FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- PRODUCTS (Publik bisa baca produk aktif, admin semua)
CREATE POLICY "Produk dapat dibaca semua orang"
  ON public.products FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Hanya admin kelola produk"
  ON public.products FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- PRODUCT VARIANTS
CREATE POLICY "Varian produk dapat dibaca semua orang"
  ON public.product_variants FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Hanya admin kelola varian produk"
  ON public.product_variants FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- PAYMENT METHODS
CREATE POLICY "Metode pembayaran aktif dapat dibaca semua orang"
  ON public.payment_methods FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Hanya admin kelola metode pembayaran"
  ON public.payment_methods FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- SETTINGS
CREATE POLICY "Pengaturan toko dapat dibaca semua orang"
  ON public.settings FOR SELECT USING (TRUE);

CREATE POLICY "Hanya admin ubah pengaturan toko"
  ON public.settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ORDERS
CREATE POLICY "Pelanggan baca pesanan sendiri, admin baca semua"
  ON public.orders FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Hanya admin update pesanan"
  ON public.orders FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Hanya admin hapus pesanan"
  ON public.orders FOR DELETE
  USING (public.is_admin());

-- ORDER ITEMS
CREATE POLICY "Pelanggan baca item pesanan sendiri, admin baca semua"
  ON public.order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.is_admin())
    )
  );

-- PAYMENTS
CREATE POLICY "Pelanggan baca bukti bayar sendiri, admin baca semua"
  ON public.payments FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Pelanggan unggah bukti bayar untuk pesanannya"
  ON public.payments FOR INSERT
  WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.user_id = auth.uid()
    )
  );

CREATE POLICY "Hanya admin verifikasi pembayaran"
  ON public.payments FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- EXPENSES (Biaya operasional - khusus admin)
CREATE POLICY "Hanya admin akses biaya operasional"
  ON public.expenses FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- 5. SUPABASE STORAGE BUCKETS & POLICIES
-- ============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('payment-proofs', 'payment-proofs', FALSE)
ON CONFLICT (id) DO NOTHING;

-- Policy untuk product-images (public read, admin write)
CREATE POLICY "Foto produk dapat dilihat publik"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'product-images');

CREATE POLICY "Admin dapat unggah foto produk"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'product-images' AND public.is_admin());

CREATE POLICY "Admin dapat hapus foto produk"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'product-images' AND public.is_admin());

-- Policy untuk payment-proofs (user upload miliknya, owner & admin bisa lihat)
CREATE POLICY "User dan admin dapat melihat bukti bayar"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'payment-proofs' AND (
      public.is_admin() OR auth.uid()::text = (storage.foldername(name))[1]
    )
  );

CREATE POLICY "User terautentikasi dapat unggah bukti bayar"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'payment-proofs' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============================================================================
-- 6. SEED DATA AWAL
-- ============================================================================

-- Pengaturan awal
INSERT INTO public.settings (id, store_name, admin_whatsapp, shipping_fee, low_stock_threshold)
VALUES (1, 'Koperasi BNJ (Bumi Nusantara Jaya)', '6281234567890', 10000, 5)
ON CONFLICT (id) DO NOTHING;

-- Metode pembayaran awal
INSERT INTO public.payment_methods (name, type, account_number, account_name, instructions, is_active)
VALUES
  ('Transfer Bank BCA', 'bank_transfer', '1234567890', 'Koperasi BNJ', 'Transfer sesuai total tagihan lalu unggah bukti transfer.', TRUE),
  ('Transfer Bank BRI', 'bank_transfer', '001122334455', 'Koperasi BNJ', 'Transfer sesuai total tagihan lalu unggah bukti transfer.', TRUE),
  ('QRIS Koperasi BNJ', 'qris', NULL, 'Koperasi BNJ', 'Scan QRIS di atas menggunakan e-wallet atau m-banking Anda, lalu unggah bukti bayar.', TRUE),
  ('COD (Bayar di Tempat)', 'cod', NULL, 'Kurir Koperasi BNJ', 'Siapkan uang pas saat kurir mengantar pesanan ke alamat Anda.', TRUE);

-- Kategori awal
INSERT INTO public.categories (name, slug, description)
VALUES
  ('Beras', 'beras', 'Aneka beras pilihan berkualitas untuk kebutuhan rumah tangga dan usaha'),
  ('Bahan Pangan Basah', 'bahan-pangan-basah', 'Ikan segar, ayam potong, daging sapi, dan olahan beku'),
  ('Bumbu Dapur', 'bumbu-dapur', 'Bawang, cabai segar, dan bumbu pokok harian'),
  ('Bahan Kering', 'bahan-kering', 'Kecap, saus, garam, dan kebutuhan dapur kering lainnya')
ON CONFLICT (slug) DO NOTHING;

-- Produk awal (18 produk sesuai daftar)
WITH cat AS (
  SELECT id, slug FROM public.categories
)
INSERT INTO public.products (category_id, name, slug, description, unit, sell_price, cost_price, stock, is_active)
VALUES
  -- 1. Beras
  ((SELECT id FROM cat WHERE slug = 'beras'), 'Beras Bunga', 'beras-bunga', 'Beras putih pulen berkualitas tinggi, cocok untuk konsumsi harian.', 'kg', 15500, 13500, 50, TRUE),
  ((SELECT id FROM cat WHERE slug = 'beras'), 'Beras Ayam', 'beras-ayam', 'Beras pilihan bersih dan harum, tekstur pulen sedang.', 'kg', 16000, 14000, 40, TRUE),
  ((SELECT id FROM cat WHERE slug = 'beras'), 'Beras SDK', 'beras-sdk', 'Beras ekonomis berkualitas baik untuk keluarga dan warung makan.', 'kg', 14500, 12800, 5, TRUE),

  -- 2. Bahan Pangan Basah
  ((SELECT id FROM cat WHERE slug = 'bahan-pangan-basah'), 'Ikan Lele', 'ikan-lele', 'Ikan lele segar siap olah, bersih dan higienis.', 'kg', 28000, 23000, 20, TRUE),
  ((SELECT id FROM cat WHERE slug = 'bahan-pangan-basah'), 'Ikan Patin', 'ikan-patin', 'Ikan patin segar berdaging lembut, kaya protein.', 'kg', 32000, 26500, 15, TRUE),
  ((SELECT id FROM cat WHERE slug = 'bahan-pangan-basah'), 'Dori Fillet', 'dori-fillet', 'Fillet ikan dori tanpa tulang, praktis untuk digoreng atau dipanggang.', 'pack', 45000, 38000, 18, TRUE),
  ((SELECT id FROM cat WHERE slug = 'bahan-pangan-basah'), 'Ayam Potong', 'ayam-potong', 'Ayam potong segar pilihan ukuran standar keluarga.', 'ekor', 38000, 32000, 25, TRUE),
  ((SELECT id FROM cat WHERE slug = 'bahan-pangan-basah'), 'Daging Sapi', 'daging-sapi', 'Daging sapi segar potongan rendang/semur berkualitas.', 'kg', 135000, 120000, 12, TRUE),
  ((SELECT id FROM cat WHERE slug = 'bahan-pangan-basah'), 'Bakso', 'bakso', 'Bakso daging sapi kenyal dan gurih, kemasan higienis.', 'pack', 35000, 28000, 30, TRUE),

  -- 3. Bumbu Dapur
  ((SELECT id FROM cat WHERE slug = 'bumbu-dapur'), 'Bawang Merah', 'bawang-merah', 'Bawang merah pilihan segar dan kering sempurna.', 'kg', 42000, 35000, 22, TRUE),
  ((SELECT id FROM cat WHERE slug = 'bumbu-dapur'), 'Bawang Putih', 'bawang-putih', 'Bawang putih kating beraroma kuat untuk masakan.', 'kg', 40000, 34000, 25, TRUE),
  ((SELECT id FROM cat WHERE slug = 'bumbu-dapur'), 'Cabe Rawit', 'cabe-rawit', 'Cabe rawit merah segar pedas mantap.', 'kg', 55000, 46000, 14, TRUE),
  ((SELECT id FROM cat WHERE slug = 'bumbu-dapur'), 'Cabe Merah', 'cabe-merah', 'Cabe merah besar segar untuk sambal dan tumisan.', 'kg', 48000, 40000, 16, TRUE),
  ((SELECT id FROM cat WHERE slug = 'bumbu-dapur'), 'Cabe Japlak', 'cabe-japlak', 'Cabe japlak segar pilihan dengan tingkat kepedasan tinggi.', 'kg', 58000, 48000, 10, TRUE),

  -- 4. Bahan Kering
  ((SELECT id FROM cat WHERE slug = 'bahan-kering'), 'Saos Bangkok', 'saos-bangkok', 'Saos sambal bangkok manis pedas serbaguna.', 'botol', 18000, 14500, 35, TRUE),
  ((SELECT id FROM cat WHERE slug = 'bahan-kering'), 'Kecap Bango', 'kecap-bango', 'Kecap manis kedelai hitam pilihan kemasan pouch.', 'pouch', 24000, 20000, 40, TRUE),
  ((SELECT id FROM cat WHERE slug = 'bahan-kering'), 'Garam Kasar Jangka', 'garam-kasar-jangka', 'Garam dapur kasar beryodium untuk memasak dan pengawetan.', 'pack', 5000, 3500, 60, TRUE),
  ((SELECT id FROM cat WHERE slug = 'bahan-kering'), 'Garam Halus Refina', 'garam-halus-refina', 'Garam meja halus beryodium kemasan praktis.', 'pack', 6500, 4800, 55, TRUE)
ON CONFLICT (slug) DO NOTHING;

-- Tambahkan contoh varian pada Beras Bunga (per 1 kg dan per 5 kg)
INSERT INTO public.product_variants (product_id, name, unit_label, stock_multiplier, sell_price, cost_price, is_active)
SELECT id, 'Kemasan 1 kg', 'kg', 1, 15500, 13500, TRUE FROM public.products WHERE slug = 'beras-bunga'
UNION ALL
SELECT id, 'Karung 5 kg', 'karung 5kg', 5, 75000, 66000, TRUE FROM public.products WHERE slug = 'beras-bunga';

-- ============================================================================
-- CATATAN UNTUK MEMBUAT ADMIN PERTAMA:
-- Setelah user mendaftar / login lewat Google, jalankan perintah ini di SQL Editor:
-- UPDATE public.profiles SET role = 'admin' WHERE email = 'email-admin-anda@gmail.com';
-- ============================================================================
