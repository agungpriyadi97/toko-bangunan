'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter, usePathname } from 'next/navigation'
import type { Profile } from '@/lib/supabase/types'
import { Loader2, Menu, X, Home, Package, DollarSign, Warehouse, Wrench, Users, FileText, BarChart3, Receipt, ShoppingCart, History, Settings, LogOut, Store } from 'lucide-react'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)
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
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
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
        <div className="h-full px-3 md:px-4 flex items-center justify-between">
          <div className="flex items-center gap-2 md:gap-4">
            {/* Mobile menu button */}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 -ml-2 rounded-md hover:bg-gray-100 lg:hidden"
            >
              {sidebarOpen ? (
                <X className="w-5 h-5 text-gray-600" />
              ) : (
                <Menu className="w-5 h-5 text-gray-600" />
              )}
            </button>
            
            <div className="flex items-center gap-2">
              <Store className="w-5 h-5 md:w-6 md:h-6 text-primary" />
              <h1 className="text-base md:text-lg font-semibold text-gray-900">Toko Material</h1>
            </div>
          </div>
          
          <div className="flex items-center gap-2 md:gap-4">
            <div className="hidden sm:flex items-center gap-2">
              <span className="text-xs md:text-sm text-gray-600">
                {profile?.full_name}
              </span>
              <span className="text-xs px-2 py-0.5 bg-primary/10 text-primary rounded-full font-medium">
                {profile?.role === 'admin' ? 'Admin' : 'Kasir'}
              </span>
            </div>
            <button
              onClick={handleSignOut}
              className="flex items-center gap-1 md:gap-2 px-2 md:px-3 py-1.5 md:py-2 text-xs md:text-sm text-red-600 hover:text-red-700 hover:bg-red-50 rounded-md font-medium transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Overlay for mobile */}
        {sidebarOpen && (
          <div 
            className="fixed inset-0 bg-black/50 z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside className={`
          fixed lg:sticky top-14 left-0 z-40 lg:z-0
          w-64 lg:w-56 min-h-[calc(100vh-56px)] 
          bg-white border-r shadow-lg lg:shadow-none
          transform transition-transform duration-300 ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          flex flex-col
        `}>
          <nav className="flex-1 p-3 md:p-4 space-y-1 overflow-y-auto">
            {isAdmin && (
              <>
                <NavItem href="/dashboard/admin" active={pathname === '/dashboard/admin'} icon={<Home className="w-4 h-4" />}>Dashboard</NavItem>
                <NavItem href="/dashboard/admin/categories" active={pathname.includes('/categories')} icon={<Package className="w-4 h-4" />}>Kategori</NavItem>
                <NavItem href="/dashboard/admin/products" active={pathname.includes('/products')} icon={<Package className="w-4 h-4" />}>Produk</NavItem>
                <NavItem href="/dashboard/admin/pricing" active={pathname.includes('/pricing')} icon={<DollarSign className="w-4 h-4" />}>Harga & Tier</NavItem>
                <NavItem href="/dashboard/admin/stock" active={pathname.includes('/stock')} icon={<Warehouse className="w-4 h-4" />}>Stok</NavItem>
                <NavItem href="/dashboard/admin/services" active={pathname.includes('/services')} icon={<Wrench className="w-4 h-4" />}>Jasa</NavItem>
                <NavItem href="/dashboard/admin/customers" active={pathname.includes('/customers')} icon={<Users className="w-4 h-4" />}>Pelanggan</NavItem>
                <NavItem href="/dashboard/admin/quotations" active={pathname.includes('/quotations')} icon={<FileText className="w-4 h-4" />}>Penawaran</NavItem>
                <NavItem href="/dashboard/admin/reports" active={pathname.includes('/reports')} icon={<BarChart3 className="w-4 h-4" />}>Laporan</NavItem>
                <NavItem href="/dashboard/admin/ar" active={pathname.includes('/ar')} icon={<Receipt className="w-4 h-4" />}>Piutang</NavItem>
              </>
            )}
            {!isAdmin && (
              <>
                <NavItem href="/dashboard/cashier" active={pathname === '/dashboard/cashier'} icon={<ShoppingCart className="w-4 h-4" />}>POS Kasir</NavItem>
                <NavItem href="/dashboard/cashier/transactions" active={pathname.includes('/transactions')} icon={<History className="w-4 h-4" />}>Transaksi</NavItem>
              </>
            )}
            {isAdmin && (
              <div className="pt-4 border-t mt-4">
                <NavItem href="/dashboard/cashier" active={pathname.startsWith('/dashboard/cashier')} icon={<ShoppingCart className="w-4 h-4" />}>
                  Mode Kasir
                </NavItem>
              </div>
            )}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-3 md:p-4 lg:p-6 pb-20 md:pb-6 min-h-[calc(100vh-56px)] overflow-x-hidden">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t shadow-lg z-30">
        <nav className="flex justify-around py-1.5 px-2">
          {isAdmin && !pathname.startsWith('/dashboard/cashier') ? (
            <>
              <MobileNavItem href="/dashboard/admin" active={pathname === '/dashboard/admin'} icon={<Home className="w-5 h-5" />}>Home</MobileNavItem>
              <MobileNavItem href="/dashboard/admin/products" active={pathname.includes('/products')} icon={<Package className="w-5 h-5" />}>Produk</MobileNavItem>
              <MobileNavItem href="/dashboard/admin/stock" active={pathname.includes('/stock')} icon={<Warehouse className="w-5 h-5" />}>Stok</MobileNavItem>
              <MobileNavItem href="/dashboard/cashier" active={false} icon={<ShoppingCart className="w-5 h-5" />}>Kasir</MobileNavItem>
            </>
          ) : (
            <>
              <MobileNavItem href="/dashboard/cashier" active={pathname === '/dashboard/cashier'} icon={<ShoppingCart className="w-5 h-5" />}>POS</MobileNavItem>
              <MobileNavItem href="/dashboard/cashier/transactions" active={pathname.includes('/transactions')} icon={<History className="w-5 h-5" />}>Riwayat</MobileNavItem>
              {isAdmin && (
                <MobileNavItem href="/dashboard/admin" active={false} icon={<Settings className="w-5 h-5" />}>Admin</MobileNavItem>
              )}
            </>
          )}
        </nav>
      </div>
    </div>
  )
}

function NavItem({ href, active, icon, children }: { href: string; active: boolean; icon?: React.ReactNode; children: React.ReactNode }) {
  const router = useRouter()
  return (
    <button
      onClick={() => router.push(href)}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
        active
          ? 'bg-primary text-primary-foreground shadow-sm'
          : 'text-gray-700 hover:bg-gray-100 active:bg-gray-200'
      }`}
    >
      {icon && <span className={active ? 'text-primary-foreground' : 'text-gray-500'}>{icon}</span>}
      {children}
    </button>
  )
}

function MobileNavItem({ href, active, icon, children }: { href: string; active: boolean; icon?: React.ReactNode; children: React.ReactNode }) {
  const router = useRouter()
  return (
    <button
      onClick={() => router.push(href)}
      className={`flex flex-col items-center justify-center px-3 py-1.5 min-w-[60px] rounded-lg transition-colors ${
        active
          ? 'text-primary bg-primary/10'
          : 'text-gray-600 active:bg-gray-100'
      }`}
    >
      {icon}
      <span className="text-[10px] font-medium mt-0.5">{children}</span>
    </button>
  )
}
