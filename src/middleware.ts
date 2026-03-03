import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Check if using placeholder/demo values
function isPlaceholderConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  return !url || url.includes('demo-placeholder') || url.includes('your-project')
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  
  // If using placeholder config and not on setup page, redirect to setup
  if (isPlaceholderConfig() && !pathname.startsWith('/setup') && !pathname.startsWith('/_next')) {
    const url = request.nextUrl.clone()
    url.pathname = '/setup'
    return NextResponse.redirect(url)
  }

  // Allow setup page to pass through
  if (pathname === '/setup') {
    return NextResponse.next()
  }

  let supabaseResponse = NextResponse.next({
    request,
  })

  // Skip Supabase operations if using placeholder
  if (isPlaceholderConfig()) {
    return supabaseResponse
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Public paths
  const publicPaths = ['/auth/login', '/auth/callback']
  const isPublicPath = publicPaths.some(p => pathname.startsWith(p))

  // If no user and trying to access protected route
  if (!user && !isPublicPath) {
    const url = request.nextUrl.clone()
    url.pathname = '/auth/login'
    return NextResponse.redirect(url)
  }

  // If user is logged in and accessing login page, redirect to dashboard
  if (user && pathname === '/auth/login') {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    const url = request.nextUrl.clone()
    if (profile?.role === 'admin') {
      url.pathname = '/dashboard/admin'
    } else {
      url.pathname = '/dashboard/cashier'
    }
    return NextResponse.redirect(url)
  }

  // If user accessing dashboard root, redirect by role
  if (user && pathname === '/dashboard') {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    const url = request.nextUrl.clone()
    if (profile?.role === 'admin') {
      url.pathname = '/dashboard/admin'
    } else {
      url.pathname = '/dashboard/cashier'
    }
    return NextResponse.redirect(url)
  }

  // Role-based access control
  if (user && pathname.startsWith('/dashboard/admin')) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (profile?.role !== 'admin') {
      const url = request.nextUrl.clone()
      url.pathname = '/dashboard/cashier'
      return NextResponse.redirect(url)
    }
  }

  if (user && pathname.startsWith('/dashboard/cashier')) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (!profile?.role || (profile.role !== 'cashier' && profile.role !== 'admin')) {
      const url = request.nextUrl.clone()
      url.pathname = '/dashboard'
      return NextResponse.redirect(url)
    }
  }

  // Root path redirect
  if (pathname === '/') {
    if (user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

      const url = request.nextUrl.clone()
      if (profile?.role === 'admin') {
        url.pathname = '/dashboard/admin'
      } else {
        url.pathname = '/dashboard/cashier'
      }
      return NextResponse.redirect(url)
    } else {
      const url = request.nextUrl.clone()
      url.pathname = '/auth/login'
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
