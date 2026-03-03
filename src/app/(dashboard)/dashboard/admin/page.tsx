'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatRupiah } from '@/lib/utils'
import { DollarSign, ShoppingBag, AlertTriangle, Users, TrendingUp, Clock } from 'lucide-react'

interface DashboardStats {
  todaySales: number
  todayTransactions: number
  pendingAR: number
  lowStockCount: number
  totalProducts: number
  totalCustomers: number
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats>({
    todaySales: 0,
    todayTransactions: 0,
    pendingAR: 0,
    lowStockCount: 0,
    totalProducts: 0,
    totalCustomers: 0,
  })
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const today = new Date().toISOString().split('T')[0]
        const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0]

        // Today's transactions
        const { data: todayTx } = await supabase
          .from('transactions')
          .select('grand_total')
          .gte('created_at', today)
          .lt('created_at', tomorrow)

        const todaySales = todayTx?.reduce((sum, t) => sum + Number(t.grand_total), 0) || 0
        const todayTransactions = todayTx?.length || 0

        // Pending AR
        const { data: arData } = await supabase
          .from('transactions')
          .select('remaining_amount')
          .gt('remaining_amount', 0)

        const pendingAR = arData?.reduce((sum, t) => sum + Number(t.remaining_amount), 0) || 0

        // Low stock products (less than 10 base units)
        const { data: lowStock } = await supabase
          .from('inventories')
          .select('product_id')
          .lt('stock_base', 10)

        // Total products
        const { count: totalProducts } = await supabase
          .from('products')
          .select('*', { count: 'exact', head: true })
          .eq('is_active', true)

        // Total customers
        const { count: totalCustomers } = await supabase
          .from('customers')
          .select('*', { count: 'exact', head: true })

        setStats({
          todaySales,
          todayTransactions,
          pendingAR,
          lowStockCount: lowStock?.length || 0,
          totalProducts: totalProducts || 0,
          totalCustomers: totalCustomers || 0,
        })
      } catch (error) {
        console.error('Error fetching stats:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchStats()
  }, [supabase])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard Admin</h1>
        <p className="text-gray-600">Selamat datang di sistem manajemen toko material</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatsCard
          title="Penjualan Hari Ini"
          value={formatRupiah(stats.todaySales)}
          icon={<DollarSign className="h-5 w-5" />}
          color="bg-green-500"
        />
        <StatsCard
          title="Transaksi Hari Ini"
          value={stats.todayTransactions.toString()}
          icon={<ShoppingBag className="h-5 w-5" />}
          color="bg-blue-500"
        />
        <StatsCard
          title="Piutang Tertunda"
          value={formatRupiah(stats.pendingAR)}
          icon={<Clock className="h-5 w-5" />}
          color="bg-yellow-500"
        />
        <StatsCard
          title="Stok Menipis"
          value={stats.lowStockCount.toString()}
          icon={<AlertTriangle className="h-5 w-5" />}
          color="bg-red-500"
        />
        <StatsCard
          title="Total Produk"
          value={stats.totalProducts.toString()}
          icon={<TrendingUp className="h-5 w-5" />}
          color="bg-purple-500"
        />
        <StatsCard
          title="Total Pelanggan"
          value={stats.totalCustomers.toString()}
          icon={<Users className="h-5 w-5" />}
          color="bg-indigo-500"
        />
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Akses Cepat</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <QuickLink href="/dashboard/admin/products">Kelola Produk</QuickLink>
            <QuickLink href="/dashboard/admin/stock">Manajemen Stok</QuickLink>
            <QuickLink href="/dashboard/admin/reports">Lihat Laporan</QuickLink>
            <QuickLink href="/dashboard/admin/ar">Kelola Piutang</QuickLink>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Mode Kasir</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-600 mb-4">
              Beralih ke mode kasir untuk melakukan transaksi penjualan.
            </p>
            <QuickLink href="/dashboard/cashier">Buka Mode Kasir</QuickLink>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function StatsCard({ title, value, icon, color }: { title: string; value: string; icon: React.ReactNode; color: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-600">{title}</p>
            <p className="text-lg font-bold mt-1">{value}</p>
          </div>
          <div className={`${color} p-2 rounded-lg text-white`}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function QuickLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className="block p-3 rounded-lg border hover:bg-gray-50 transition-colors text-sm font-medium"
    >
      {children}
    </a>
  )
}
