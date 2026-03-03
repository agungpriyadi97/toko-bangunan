'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { useAuth, canAccessAdmin } from '@/lib/hooks/useAuth'
import {
  LayoutDashboard,
  Package,
  Tag,
  Warehouse,
  Wrench,
  Users,
  FileText,
  BarChart3,
  CreditCard,
  ShoppingCart,
  Receipt,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'

interface MobileNavProps {
  isOpen: boolean
  onClose: () => void
}

interface NavItem {
  title: string
  href: string
  icon: React.ReactNode
}

const adminNavItems: NavItem[] = [
  { title: 'Dashboard', href: '/dashboard/admin', icon: <LayoutDashboard className="h-5 w-5" /> },
  { title: 'Kategori', href: '/dashboard/admin/categories', icon: <Tag className="h-5 w-5" /> },
  { title: 'Produk', href: '/dashboard/admin/products', icon: <Package className="h-5 w-5" /> },
  { title: 'Harga', href: '/dashboard/admin/pricing', icon: <Tag className="h-5 w-5" /> },
  { title: 'Stok', href: '/dashboard/admin/stock', icon: <Warehouse className="h-5 w-5" /> },
  { title: 'Jasa', href: '/dashboard/admin/services', icon: <Wrench className="h-5 w-5" /> },
  { title: 'Pelanggan', href: '/dashboard/admin/customers', icon: <Users className="h-5 w-5" /> },
  { title: 'Penawaran', href: '/dashboard/admin/quotations', icon: <FileText className="h-5 w-5" /> },
  { title: 'Laporan', href: '/dashboard/admin/reports', icon: <BarChart3 className="h-5 w-5" /> },
  { title: 'Piutang', href: '/dashboard/admin/ar', icon: <CreditCard className="h-5 w-5" /> }
]

const cashierNavItems: NavItem[] = [
  { title: 'Kasir (POS)', href: '/dashboard/cashier', icon: <ShoppingCart className="h-5 w-5" /> },
  { title: 'Transaksi', href: '/dashboard/cashier/transactions', icon: <Receipt className="h-5 w-5" /> }
]

export function MobileNav({ isOpen, onClose }: MobileNavProps) {
  const pathname = usePathname()
  const { user, logout } = useAuth()
  
  const isAdmin = canAccessAdmin(user)
  const navItems = isAdmin ? adminNavItems : cashierNavItems

  const isActive = (href: string) => {
    if (href === '/dashboard/admin' || href === '/dashboard/cashier') {
      return pathname === href
    }
    return pathname.startsWith(href)
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/50" 
        onClick={onClose}
      />
      
      {/* Sidebar */}
      <div className="fixed inset-y-0 left-0 w-72 bg-white shadow-xl">
        <div className="flex h-16 items-center justify-between px-4 border-b">
          <span className="font-bold text-lg">Menu</span>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>
        
        <ScrollArea className="h-[calc(100vh-8rem)]">
          <nav className="p-4 space-y-1">
            {navItems.map((item) => (
              <Link key={item.href} href={item.href} onClick={onClose}>
                <Button
                  variant="ghost"
                  className={cn(
                    'w-full justify-start gap-3',
                    isActive(item.href) && 'bg-emerald-50 text-emerald-600'
                  )}
                >
                  {item.icon}
                  <span>{item.title}</span>
                </Button>
              </Link>
            ))}
          </nav>
        </ScrollArea>
        
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t bg-white">
          <Button
            variant="outline"
            className="w-full justify-start gap-3"
            onClick={() => {
              logout()
              onClose()
            }}
          >
            <X className="h-5 w-5" />
            <span>Keluar</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
