import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Jika env belum diisi (misal saat build awal), lewati pengecekan sesi
  if (!url || !anonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  // Rute yang wajib login
  const protectedCustomerPaths = ['/checkout', '/pesanan', '/profil', '/invoice'];
  const isProtectedCustomer = protectedCustomerPaths.some((p) =>
    pathname.startsWith(p)
  );
  const isAdminPath = pathname.startsWith('/admin');

  if ((isProtectedCustomer || isAdminPath) && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/masuk';
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Perlindungan server-side untuk /admin: cek role di tabel profiles
  if (isAdminPath && user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'admin') {
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = '/';
      homeUrl.searchParams.set('pesan', 'akses-ditolak');
      return NextResponse.redirect(homeUrl);
    }
  }

  return supabaseResponse;
}
