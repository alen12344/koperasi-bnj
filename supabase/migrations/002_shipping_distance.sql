-- ============================================================================
-- MIGRASI 002: Ongkos Kirim Otomatis Berdasarkan Jarak per KM
-- Jalankan di Supabase SQL Editor
-- ============================================================================

-- 1. Tambah kolom lokasi toko & tarif ongkir per km di tabel settings
ALTER TABLE public.settings
  ADD COLUMN IF NOT EXISTS store_address TEXT DEFAULT 'Jakarta, Indonesia',
  ADD COLUMN IF NOT EXISTS store_lat DOUBLE PRECISION DEFAULT -6.2088,
  ADD COLUMN IF NOT EXISTS store_lng DOUBLE PRECISION DEFAULT 106.8456,
  ADD COLUMN IF NOT EXISTS shipping_per_km INTEGER NOT NULL DEFAULT 3000 CHECK (shipping_per_km >= 0),
  ADD COLUMN IF NOT EXISTS shipping_min_fee INTEGER NOT NULL DEFAULT 5000 CHECK (shipping_min_fee >= 0);

-- 2. Tambah kolom jarak & koordinat pada orders agar tercatat di invoice
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS distance_km NUMERIC(8, 2),
  ADD COLUMN IF NOT EXISTS customer_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS customer_lng DOUBLE PRECISION;

-- 3. Fungsi hitung jarak Haversine (km) dengan faktor rute 1.25x
CREATE OR REPLACE FUNCTION public.calculate_distance_km(
  lat1 DOUBLE PRECISION,
  lon1 DOUBLE PRECISION,
  lat2 DOUBLE PRECISION,
  lon2 DOUBLE PRECISION
)
RETURNS NUMERIC
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  r DOUBLE PRECISION := 6371; -- Radius bumi dalam km
  dlat DOUBLE PRECISION;
  dlon DOUBLE PRECISION;
  a DOUBLE PRECISION;
  c DOUBLE PRECISION;
BEGIN
  IF lat1 IS NULL OR lon1 IS NULL OR lat2 IS NULL OR lon2 IS NULL THEN
    RETURN NULL;
  END IF;

  dlat := RADIANS(lat2 - lat1);
  dlon := RADIANS(lon2 - lon1);
  a := SIN(dlat / 2) * SIN(dlat / 2) +
       COS(RADIANS(lat1)) * COS(RADIANS(lat2)) *
       SIN(dlon / 2) * SIN(dlon / 2);
  c := 2 * ATAN2(SQRT(a), SQRT(1 - a));

  -- Kalikan 1.25 untuk estimasi jarak jalan raya
  RETURN ROUND((r * c * 1.25)::NUMERIC, 2);
END;
$$;

-- 4. Perbarui RPC create_order_with_stock agar mendukung koordinat & hitung ongkir per km di SERVER
CREATE OR REPLACE FUNCTION public.create_order_with_stock(
  p_customer_name TEXT,
  p_customer_whatsapp TEXT,
  p_shipping_address TEXT,
  p_delivery_method TEXT,
  p_payment_method_id UUID,
  p_notes TEXT,
  p_items JSONB,
  p_customer_lat DOUBLE PRECISION DEFAULT NULL,
  p_customer_lng DOUBLE PRECISION DEFAULT NULL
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
  v_distance_km NUMERIC(8, 2) := NULL;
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

  -- Hitung ongkir di server: jika kurir & ada koordinat toko+pelanggan, hitung per km
  IF p_delivery_method = 'courier' THEN
    IF p_customer_lat IS NOT NULL AND p_customer_lng IS NOT NULL
       AND v_settings.store_lat IS NOT NULL AND v_settings.store_lng IS NOT NULL THEN
      v_distance_km := public.calculate_distance_km(
        v_settings.store_lat,
        v_settings.store_lng,
        p_customer_lat,
        p_customer_lng
      );
      v_shipping_fee := GREATEST(
        COALESCE(v_settings.shipping_min_fee, 5000),
        CEIL(v_distance_km)::INTEGER * COALESCE(v_settings.shipping_per_km, 3000)
      );
    ELSE
      v_shipping_fee := v_settings.shipping_fee;
    END IF;
  ELSE
    v_shipping_fee := 0;
  END IF;

  v_invoice := public.generate_invoice_number();

  INSERT INTO public.orders (
    invoice_number,
    user_id,
    customer_name,
    customer_whatsapp,
    shipping_address,
    delivery_method,
    shipping_fee,
    distance_km,
    customer_lat,
    customer_lng,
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
    v_distance_km,
    p_customer_lat,
    p_customer_lng,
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

  FOR v_item IN
    SELECT value FROM jsonb_array_elements(p_items)
    ORDER BY (value ->> 'product_id')
  LOOP
    v_qty := (v_item ->> 'quantity')::INTEGER;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Jumlah produk harus lebih dari 0.';
    END IF;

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

    IF v_product.stock < v_needed_stock THEN
      RAISE EXCEPTION 'Stok % tidak mencukupi (tersisa %, diminta %).', v_product.name, v_product.stock, v_needed_stock;
    END IF;

    UPDATE public.products
    SET stock = stock - v_needed_stock
    WHERE id = v_product.id;

    v_item_subtotal := v_unit_sell * v_qty;
    v_subtotal := v_subtotal + v_item_subtotal;
    v_total_cost := v_total_cost + (v_unit_cost * v_qty);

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

  v_total_amount := v_subtotal + v_shipping_fee;

  UPDATE public.orders
  SET subtotal = v_subtotal,
      total_amount = v_total_amount,
      total_cost = v_total_cost
  WHERE id = v_order_id;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'invoice_number', v_invoice,
    'total_amount', v_total_amount,
    'shipping_fee', v_shipping_fee,
    'distance_km', v_distance_km
  );
END;
$$;
