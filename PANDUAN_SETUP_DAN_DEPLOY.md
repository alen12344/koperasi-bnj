# Panduan Setup & Deploy — Website E-Commerce Koperasi BNJ (Bumi Nusantara Jaya)

Panduan ini dirancang khusus agar mudah diikuti menggunakan layanan **100% gratis** (Supabase Free Tier + Vercel Hobby Tier).

---

## 1. Membuat Proyek Supabase (Gratis)
1. Buka [supabase.com](https://supabase.com) dan login (bisa pakai akun GitHub).
2. Klik **New Project**.
3. Isi nama proyek, misalnya `koperasi-bnj`, buat **Database Password** (simpan baik-baik), pilih region **Singapore** (terdekat dari Indonesia).
4. Tunggu 1–2 menit hingga proyek selesai disiapkan.
5. Masuk ke menu **Project Settings** -> **API**:
   - Salin **Project URL** (untuk `NEXT_PUBLIC_SUPABASE_URL`)
   - Salin **anon public key** (untuk `NEXT_PUBLIC_SUPABASE_ANON_KEY`)

---

## 2. Menjalankan Migrasi Database & Seed Produk
1. Di dashboard Supabase, buka menu **SQL Editor** di sidebar kiri.
2. Klik **New query**.
3. Buka file `supabase/migrations/001_initial_schema.sql` dari proyek ini, salin seluruh isinya, lalu tempel ke SQL Editor.
4. Klik **Run** (atau tekan `Ctrl + Enter`).
5. Pastikan muncul pesan sukses (`Success. No rows returned`).
   - Skema tabel (`profiles`, `categories`, `products`, `product_variants`, `orders`, `order_items`, `payments`, `payment_methods`, `settings`, `expenses`), RLS, fungsi RPC stok transaksional (`create_order_with_stock`), bucket Storage (`product-images`, `payment-proofs`), dan 18 produk awal otomatis terpasang.

---

## 3. Mengaktifkan Login Google (OAuth)
1. Buka [Google Cloud Console](https://console.cloud.google.com/) dan buat proyek baru (misal `Koperasi BNJ`).
2. Masuk ke **APIs & Services** -> **OAuth consent screen**:
   - Pilih **External**, isi App Name: `Koperasi BNJ`, User support email & Developer email.
   - Simpan hingga selesai.
3. Masuk ke **APIs & Services** -> **Credentials** -> **Create Credentials** -> **OAuth client ID**:
   - Application type: **Web application**.
   - Di bagian **Authorized redirect URIs**, masukkan Callback URL dari Supabase:
     `https://<PROJECT-REF>.supabase.co/auth/v1/callback`
     *(Anda bisa menyalin URL persisnya dari Supabase Dashboard -> Authentication -> Providers -> Google)*.
   - Klik **Create**, lalu salin **Client ID** dan **Client Secret**.
4. Kembali ke Supabase Dashboard -> **Authentication** -> **Providers** -> **Google**:
   - Aktifkan toggle **Enable Sign in with Google**.
   - Tempel **Client ID** dan **Client Secret**, lalu klik **Save**.
5. Di Supabase Dashboard -> **Authentication** -> **URL Configuration**:
   - **Site URL**: `http://localhost:3000` (saat lokal) atau URL Vercel Anda (`https://koperasi-bnj.vercel.app`) saat sudah deploy.
   - **Redirect URLs**: tambahkan `http://localhost:3000/auth/callback` dan `https://<domain-vercel-anda>.vercel.app/auth/callback`.

---

## 4. Menjalankan Secara Lokal
1. Salin `.env.example` menjadi `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Isi `.env.local` dengan URL dan Anon Key Supabase Anda:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbG...
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ADMIN_EMAIL=admin@koperasibnj.id
   ```
3. Install dependensi dan jalankan server lokal:
   ```bash
   npm install
   npm run dev
   ```
4. Buka `http://localhost:3000` di browser.

---

## 5. Membuat Akun Admin Pertama
Untuk keamanan, pendaftaran publik selalu otomatis menjadi role `customer`. Untuk menjadikan akun Anda sebagai **Admin**:
1. Daftar atau login terlebih dahulu lewat halaman `/daftar` atau tombol **Masuk dengan Google** di `/masuk`.
2. Anda bisa menggunakan cara A (otomatis via `.env` saat pertama kali login) atau cara B (langsung lewat SQL Editor — **paling disarankan**):
   - Buka Supabase **SQL Editor** dan jalankan:
     ```sql
     UPDATE public.profiles
     SET role = 'admin'
     WHERE email = 'email-admin-anda@gmail.com';
     ```
3. Refresh halaman atau login ulang, maka menu **Dashboard Admin** (`/admin`) sudah bisa diakses.

---

## 6. Deploy ke Vercel (Gratis)
1. Push kode proyek ke repositori GitHub Anda.
2. Buka [vercel.com](https://vercel.com), login dengan GitHub, klik **Add New...** -> **Project**.
3. Pilih repositori `koperasi-bnj`, lalu klik **Import**.
4. Di bagian **Environment Variables**, masukkan:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL` = `https://nama-proyek-anda.vercel.app`
   - `ADMIN_EMAIL` = email admin Anda
5. Klik **Deploy** dan tunggu hingga proses build selesai.
6. Setelah mendapat URL Vercel, jangan lupa update **Site URL** dan **Redirect URLs** di Supabase Authentication -> URL Configuration agar login Google berjalan lancar di produksi.
