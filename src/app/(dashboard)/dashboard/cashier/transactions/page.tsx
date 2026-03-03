'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Loader2, Search, Eye, Printer } from 'lucide-react'
import { formatRupiah, formatDateTime, getStatusColor, getStatusLabel } from '@/lib/utils'
import type { Transaction, Customer } from '@/lib/supabase/types'

interface TransactionWithDetails extends Transaction {
  customer?: Customer
}

export default function TransactionsPage() {
  const [search, setSearch] = useState('')
  const [transactions, setTransactions] = useState<TransactionWithDetails[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) {
          setTransactions([])
          return
        }

        const { data } = await supabase
          .from('transactions')
          .select('id, invoice_no, created_at, payment_method, payment_state, grand_total, customer:customers(id, name)')
          .eq('cashier_id', user.id)
          .order('created_at', { ascending: false })
          .limit(50)

        setTransactions((data || []) as TransactionWithDetails[])
      } catch (error) {
        console.error('Error fetching transactions:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [supabase])

  const filteredTransactions = useMemo(() =>
    transactions.filter(t =>
      t.invoice_no.toLowerCase().includes(search.toLowerCase()) ||
      (t.customer?.name?.toLowerCase().includes(search.toLowerCase()) ?? false)
    ),
    [transactions, search]
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Riwayat Transaksi</h1>
        <p className="text-gray-600">Daftar transaksi yang Anda proses</p>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Cari invoice atau pelanggan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center h-48">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Pelanggan</TableHead>
                  <TableHead>Metode</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTransactions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-gray-500 py-8">
                      Tidak ada transaksi
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredTransactions.map((t) => (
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
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="sm" asChild>
                            <a href={`/dashboard/cashier/transactions/${t.id}`}>
                              <Eye className="w-4 h-4" />
                            </a>
                          </Button>
                          <Button variant="ghost" size="sm" asChild>
                            <a href={`/dashboard/cashier/receipt/${t.id}`} target="_blank">
                              <Printer className="w-4 h-4" />
                            </a>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
