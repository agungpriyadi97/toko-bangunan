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
  Settings,
  LogOut,
  ChevronDown,
  Building2
} from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@/components/ui/collapsible'

interface NavItem {
  title: string
  href?: string
  icon: React.ReactNode
  children?: { title: string; href: string }[]
  adminOnly?: boolean
}

const adminNavItems: NavItem[] = [
  {
    title: 'Dashboard',
    href: '/dashboard/admin',
    icon: <LayoutDashboard className="h-4 w-4" />
  },
  {
    title: 'Kategori',
    href: '/dashboard/admin/categories',
    icon: <Tag className="h-4 w-4" />
  },
  {
    title: 'Produk',
    href: '/dashboard/admin/products',
    icon: <Package className="h-4 w-4" />
  },
  {
    title: 'Harga',
    href: '/dashboard/admin/pricing',
    icon: <Tag className="h-4 w-4" />
  },
  {
    title: 'Stok',
    href: '/dashboard/admin/stock',
    icon: <Warehouse className="h-4 w-4" />
  },
  {
    title: 'Jasa',
    href: '/dashboard/admin/services',
    icon: <Wrench className="h-4 w-4" />
  },
  {
    title: 'Pelanggan',
    href: '/dashboard/admin/customers',
    icon: <Users className="h-4 w-4" />
  },
  {
    title: 'Penawaran',
    href: '/dashboard/admin/quotations',
    icon: <FileText className="h-4 w-4" />
  },
  {
    title: 'Laporan',
    href: '/dashboard/admin/reports',
    icon: <BarChart3 className="h-4 w-4" />
  },
  {
    title: 'Piutang',
    href: '/dashboard/admin/ar',
    icon: <CreditCard className="h-4 w-4" />
  }
]

const cashierNavItems: NavItem[] = [
  {
    title: 'Kasir (POS)',
    href: '/dashboard/cashier',
    icon: <ShoppingCart className="h-4 w-4" />
  },
  {
    title: 'Transaksi',
    href: '/dashboard/cashier/transactions',
    icon: <Receipt className="h-4 w-4" />
  }
]

export function Sidebar() {
  const pathname = usePathname()
  const { user, logout } = useAuth()
  const [expandedMenus, setExpandedMenus] = useState<string[]>([])
  
  const isAdmin = canAccessAdmin(user)
  const navItems = isAdmin ? adminNavItems : cashierNavItems

  const toggleMenu = (title: string) => {
    setExpandedMenus((prev) =>
      prev.includes(title)
        ? prev.filter((m) => m !== title)
        : [...prev, title]
    )
  }

  const isActive = (href: string) => {
    if (href === '/dashboard/admin' || href === '/dashboard/cashier') {
      return pathname === href
    }
    return pathname.startsWith(href)
  }

  return (
    <div className="flex h-full w-64 flex-col bg-slate-900 text-white">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2 px-4 border-b border-slate-700">
        <Building2 className="h-6 w-6 text-emerald-400" />
        <span className="font-bold text-lg">Toko Material</span>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 px-2 py-4">
        <nav className="space-y-1">
          {navItems.map((item) => {
            if (item.children) {
              const isExpanded = expandedMenus.includes(item.title)
              const hasActiveChild = item.children.some((child) =>
                isActive(child.href)
              )

              return (
                <Collapsible
                  key={item.title}
                  open={isExpanded || hasActiveChild}
                  onOpenChange={() => toggleMenu(item.title)}
                >
                  <CollapsibleTrigger asChild>
                    <Button
                      variant="ghost"
                      className={cn(
                        'w-full justify-start gap-3 text-slate-300 hover:text-white hover:bg-slate-800',
                        hasActiveChild && 'bg-slate-800 text-white'
                      )}
                    >
                      {item.icon}
                      <span className="flex-1 text-left">{item.title}</span>
                      <ChevronDown
                        className={cn(
                          'h-4 w-4 transition-transform',
                          (isExpanded || hasActiveChild) && 'rotate-180'
                        )}
                      />
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pl-8 space-y-1 mt-1">
                    {item.children.map((child) => (
                      <Link key={child.href} href={child.href}>
                        <Button
                          variant="ghost"
                          className={cn(
                            'w-full justify-start text-slate-400 hover:text-white hover:bg-slate-800',
                            isActive(child.href) && 'bg-emerald-600/20 text-emerald-400 hover:text-emerald-400'
                          )}
                        >
                          {child.title}
                        </Button>
                      </Link>
                    ))}
                  </CollapsibleContent>
                </Collapsible>
              )
            }

            return (
              <Link key={item.href} href={item.href!}>
                <Button
                  variant="ghost"
                  className={cn(
                    'w-full justify-start gap-3 text-slate-300 hover:text-white hover:bg-slate-800',
                    isActive(item.href!) && 'bg-emerald-600/20 text-emerald-400 hover:text-emerald-400'
                  )}
                >
                  {item.icon}
                  <span>{item.title}</span>
                </Button>
              </Link>
            )
          })}
        </nav>
      </ScrollArea>

      {/* User section */}
      <div className="border-t border-slate-700 p-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-700">
            {user?.name?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{user?.name}</p>
            <p className="text-xs text-slate-400 capitalize">{user?.role}</p>
          </div>
        </div>
        <Button
          variant="ghost"
          className="w-full justify-start gap-3 text-slate-400 hover:text-white hover:bg-slate-800"
          onClick={() => logout()}
        >
          <LogOut className="h-4 w-4" />
          <span>Keluar</span>
        </Button>
      </div>
    </div>
  )
}
