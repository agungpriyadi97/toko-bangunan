'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Loader2, Download, DollarSign, ShoppingBag, TrendingUp } from 'lucide-react'
import { formatRupiah, formatDateTime, getStatusColor, getStatusLabel } from '@/lib/utils'
import type { Transaction, Customer } from '@/lib/supabase/types'

interface TransactionWithDetails extends Transaction {
  customer?: Customer
}

export default function ReportsPage() {
  const [transactions, setTransactions] = useState<TransactionWithDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [fromDate, setFromDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [paymentMethod, setPaymentMethod] = useState<string>('all')
  const [paymentState, setPaymentState] = useState<string>('all')
  const supabase = createClient()

  const fetchTransactions = async () => {
    setLoading(true)
    
    let query = supabase
      .from('transactions')
      .select('*, customer:customers(*)')
      .gte('created_at', fromDate)
      .lte('created_at', `${toDate}T23:59:59`)
      .order('created_at', { ascending: false })

    if (paymentMethod !== 'all') {
      query = query.eq('payment_method', paymentMethod)
    }
    if (paymentState !== 'all') {
      query = query.eq('payment_state', paymentState)
    }

    const { data } = await query
    setTransactions(data || [])
    setLoading(false)
  }

  useEffect(() => {
    fetchTransactions()
  }, [fromDate, toDate, paymentMethod, paymentState])

  const stats = {
    totalSales: transactions.reduce((sum, t) => sum + Number(t.grand_total), 0),
    totalTransactions: transactions.length,
    totalPaid: transactions.reduce((sum, t) => sum + Number(t.paid_amount), 0),
    totalRemaining: transactions.reduce((sum, t) => sum + Number(t.remaining_amount), 0),
    cashSales: transactions.filter(t => t.payment_method === 'cash').reduce((sum, t) => sum + Number(t.paid_amount), 0),
    transferSales: transactions.filter(t => t.payment_method === 'transfer').reduce((sum, t) => sum + Number(t.paid_amount), 0),
  }

  const exportCSV = async () => {
    setExporting(true)
    try {
      const headers = ['Invoice', 'Tanggal', 'Pelanggan', 'Metode', 'Status', 'Total', 'Dibayar', 'Sisa']
      const rows = transactions.map(t => [
        t.invoice_no,
        formatDateTime(t.created_at),
        t.customer?.name || '-',
        t.payment_method === 'cash' ? 'Tunai' : 'Transfer',
        getStatusLabel(t.payment_state),
        t.grand_total,
        t.paid_amount,
        t.remaining_amount
      ])

      const csvContent = '\uFEFF' + [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n')
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `laporan-${fromDate}-${toDate}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Laporan</h1>
          <p className="text-gray-600">Laporan transaksi dan penjualan</p>
        </div>
        <Button onClick={exportCSV} disabled={exporting}>
          <Download className="w-4 h-4 mr-2" />
          {exporting ? 'Mengekspor...' : 'Export CSV'}
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Dari</label>
              <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-40" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Sampai</label>
              <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-40" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Metode</label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua</SelectItem>
                  <SelectItem value="cash">Tunai</SelectItem>
                  <SelectItem value="transfer">Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Status</label>
              <Select value={paymentState} onValueChange={setPaymentState}>
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua</SelectItem>
                  <SelectItem value="paid">Lunas</SelectItem>
                  <SelectItem value="partial">Sebagian</SelectItem>
                  <SelectItem value="credit">Piutang</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Penjualan</p>
                <p className="text-xl font-bold">{formatRupiah(stats.totalSales)}</p>
              </div>
              <DollarSign className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Jumlah Transaksi</p>
                <p className="text-xl font-bold">{stats.totalTransactions}</p>
              </div>
              <ShoppingBag className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Tunai</p>
                <p className="text-xl font-bold">{formatRupiah(stats.cashSales)}</p>
              </div>
              <DollarSign className="w-8 h-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Transfer</p>
                <p className="text-xl font-bold">{formatRupiah(stats.transferSales)}</p>
              </div>
              <TrendingUp className="w-8 h-8 text-indigo-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Transactions Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Daftar Transaksi</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Tanggal</TableHead>
                <TableHead>Pelanggan</TableHead>
                <TableHead>Metode</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Dibayar</TableHead>
                <TableHead className="text-right">Sisa</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : transactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-gray-500 py-8">
                    Tidak ada transaksi
                  </TableCell>
                </TableRow>
              ) : (
                transactions.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.invoice_no}</TableCell>
                    <TableCell className="text-sm">{formatDateTime(t.created_at)}</TableCell>
                    <TableCell>{t.customer?.name || '-'}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{t.payment_method === 'cash' ? 'Tunai' : 'Transfer'}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(t.payment_state)}>
                        {getStatusLabel(t.payment_state)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">{formatRupiah(t.grand_total)}</TableCell>
                    <TableCell className="text-right">{formatRupiah(t.paid_amount)}</TableCell>
                    <TableCell className="text-right">
                      {t.remaining_amount > 0 ? (
                        <span className="text-red-600">{formatRupiah(t.remaining_amount)}</span>
                      ) : '-'}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
