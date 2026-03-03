'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter, usePathname } from 'next/navigation'
import type { Profile } from '@/lib/supabase/types'
import { Loader2 } from 'lucide-react'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const pathname = usePathname()
  const supabase = createClient()

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (!user) {
        router.push('/auth/login')
        return
      }

      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single()

      if (!profileData) {
        router.push('/auth/login')
        return
      }

      setProfile(profileData)
      setLoading(false)
    }

    checkAuth()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        router.push('/auth/login')
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [router, supabase])

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/auth/login')
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  const isAdmin = profile?.role === 'admin'
  const isAdminRoute = pathname.startsWith('/dashboard/admin')

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="sticky top-0 z-50 h-14 bg-white border-b shadow-sm">
        <div className="h-full px-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-lg font-semibold text-gray-900">Toko Material</h1>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">
              {profile?.full_name} ({profile?.role})
            </span>
            <button
              onClick={handleSignOut}
              className="text-sm text-red-600 hover:text-red-700 font-medium"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside className="hidden md:flex w-56 min-h-[calc(100vh-56px)] bg-white border-r flex-col">
          <nav className="flex-1 p-4 space-y-1">
            {isAdmin && (
              <>
                <NavItem href="/dashboard/admin" active={pathname === '/dashboard/admin'}>Dashboard</NavItem>
                <NavItem href="/dashboard/admin/categories" active={pathname.includes('/categories')}>Kategori</NavItem>
                <NavItem href="/dashboard/admin/products" active={pathname.includes('/products')}>Produk</NavItem>
                <NavItem href="/dashboard/admin/pricing" active={pathname.includes('/pricing')}>Harga & Tier</NavItem>
                <NavItem href="/dashboard/admin/stock" active={pathname.includes('/stock')}>Stok</NavItem>
                <NavItem href="/dashboard/admin/services" active={pathname.includes('/services')}>Jasa</NavItem>
                <NavItem href="/dashboard/admin/customers" active={pathname.includes('/customers')}>Pelanggan</NavItem>
                <NavItem href="/dashboard/admin/quotations" active={pathname.includes('/quotations')}>Penawaran</NavItem>
                <NavItem href="/dashboard/admin/reports" active={pathname.includes('/reports')}>Laporan</NavItem>
                <NavItem href="/dashboard/admin/ar" active={pathname.includes('/ar')}>Piutang</NavItem>
              </>
            )}
            {!isAdmin && (
              <>
                <NavItem href="/dashboard/cashier" active={pathname === '/dashboard/cashier'}>POS Kasir</NavItem>
                <NavItem href="/dashboard/cashier/transactions" active={pathname.includes('/transactions')}>Transaksi</NavItem>
              </>
            )}
            {isAdmin && (
              <div className="pt-4 border-t mt-4">
                <NavItem href="/dashboard/cashier" active={pathname.startsWith('/dashboard/cashier')}>
                  Mode Kasir
                </NavItem>
              </div>
            )}
          </nav>
        </aside>

        {/* Mobile Navigation */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t z-50">
          <nav className="flex justify-around py-2">
            {isAdmin && !pathname.startsWith('/dashboard/cashier') ? (
              <>
                <MobileNavItem href="/dashboard/admin" active={pathname === '/dashboard/admin'}>Home</MobileNavItem>
                <MobileNavItem href="/dashboard/admin/products" active={pathname.includes('/products')}>Produk</MobileNavItem>
                <MobileNavItem href="/dashboard/admin/reports" active={pathname.includes('/reports')}>Laporan</MobileNavItem>
                <MobileNavItem href="/dashboard/cashier" active={false}>Kasir</MobileNavItem>
              </>
            ) : (
              <>
                <MobileNavItem href="/dashboard/cashier" active={pathname === '/dashboard/cashier'}>POS</MobileNavItem>
                <MobileNavItem href="/dashboard/cashier/transactions" active={pathname.includes('/transactions')}>Riwayat</MobileNavItem>
                {isAdmin && (
                  <MobileNavItem href="/dashboard/admin" active={false}>Admin</MobileNavItem>
                )}
              </>
            )}
          </nav>
        </div>

        {/* Main Content */}
        <main className="flex-1 p-4 pb-20 md:pb-4 min-h-[calc(100vh-56px)]">
          {children}
        </main>
      </div>
    </div>
  )
}

function NavItem({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  const router = useRouter()
  return (
    <button
      onClick={() => router.push(href)}
      className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium transition-colors ${
        active
          ? 'bg-primary text-primary-foreground'
          : 'text-gray-700 hover:bg-gray-100'
      }`}
    >
      {children}
    </button>
  )
}

function MobileNavItem({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  const router = useRouter()
  return (
    <button
      onClick={() => router.push(href)}
      className={`flex flex-col items-center px-3 py-1 text-xs font-medium ${
        active ? 'text-primary' : 'text-gray-600'
      }`}
    >
      {children}
    </button>
  )
}
