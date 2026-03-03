'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Loader2, DollarSign, Clock, Plus, Phone, PhoneCall, AlertTriangle, MessageCircle } from 'lucide-react'
import { formatRupiah, formatDateTime, formatNumber, getStatusColor, getStatusLabel } from '@/lib/utils'
import type { Transaction, Customer, TransactionPayment } from '@/lib/supabase/types'

interface TransactionWithDetails extends Transaction {
  customer?: Customer
  payments: TransactionPayment[]
}

export default function ARPage() {
  const [transactions, setTransactions] = useState<TransactionWithDetails[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [filterCustomer, setFilterCustomer] = useState<string>('all')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionWithDetails | null>(null)
  const [paymentAmount, setPaymentAmount] = useState(0)
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'transfer'>('cash')
  const [paymentReference, setPaymentReference] = useState('')
  const [saving, setSaving] = useState(false)
  const supabase = createClient()

  const fetchData = async () => {
    setLoading(true)
    
    const { data: txData } = await supabase
      .from('transactions')
      .select(`
        *,
        customer:customers(*),
        payments:transaction_payments(*)
      `)
      .gt('remaining_amount', 0)
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false })
    setTransactions(txData || [])

    const { data: customersData } = await supabase
      .from('customers')
      .select('*')
      .order('name')
    setCustomers(customersData || [])

    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [])

  const openPaymentDialog = (tx: TransactionWithDetails) => {
    setSelectedTransaction(tx)
    setPaymentAmount(Number(tx.remaining_amount))
    setPaymentMethod('cash')
    setPaymentReference('')
    setDialogOpen(true)
  }

  const handlePayment = async () => {
    if (!selectedTransaction || paymentAmount <= 0) return

    setSaving(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      
      const { error } = await supabase.rpc('record_payment', {
        p_transaction_id: selectedTransaction.id,
        p_method: paymentMethod,
        p_amount: paymentAmount,
        p_reference: paymentReference || null,
        p_created_by: user?.id || null
      })

      if (error) throw error

      setDialogOpen(false)
      fetchData()
    } catch (error) {
      console.error('Error:', error)
      alert('Terjadi kesalahan')
    } finally {
      setSaving(false)
    }
  }

  const isOverdue = (dueDate: string | null) => {
    if (!dueDate) return false
    return new Date(dueDate) < new Date()
  }

  const getDaysOverdue = (dueDate: string | null) => {
    if (!dueDate) return 0
    const due = new Date(dueDate)
    const today = new Date()
    const diff = Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24))
    return diff > 0 ? diff : 0
  }

  const filteredTransactions = transactions.filter(t => {
    if (filterCustomer !== 'all' && t.customer_id !== filterCustomer) return false
    if (filterStatus === 'overdue' && !isOverdue(t.due_date)) return false
    if (filterStatus === 'not_overdue' && isOverdue(t.due_date)) return false
    return true
  })

  const totalAR = transactions.reduce((sum, t) => sum + Number(t.remaining_amount), 0)
  const overdueTransactions = transactions.filter(t => isOverdue(t.due_date))
  const overdueAmount = overdueTransactions.reduce((sum, t) => sum + Number(t.remaining_amount), 0)
  const overdueCount = overdueTransactions.length

  // Group overdue by customer for quick call list
  const overdueByCustomer = overdueTransactions.reduce((acc, t) => {
    const customerId = t.customer_id || 'unknown'
    if (!acc[customerId]) {
      acc[customerId] = {
        customer: t.customer,
        totalAmount: 0,
        transactions: []
      }
    }
    acc[customerId].totalAmount += Number(t.remaining_amount)
    acc[customerId].transactions.push(t)
    return acc
  }, {} as Record<string, { customer?: Customer; totalAmount: number; transactions: TransactionWithDetails[] }>)

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Piutang / Tempo</h1>
          <p className="text-gray-600">Kelola pembayaran piutang pelanggan</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Piutang</p>
                <p className="text-xl font-bold text-red-600">{formatRupiah(totalAR)}</p>
              </div>
              <DollarSign className="w-8 h-8 text-red-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Jumlah Transaksi</p>
                <p className="text-xl font-bold">{transactions.length}</p>
              </div>
              <Clock className="w-8 h-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-red-600">Jatuh Tempo</p>
                <p className="text-xl font-bold text-red-600">{overdueCount} transaksi</p>
                <p className="text-sm text-red-500">{formatRupiah(overdueAmount)}</p>
              </div>
              <AlertTriangle className="w-8 h-8 text-red-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Belum Jatuh Tempo</p>
                <p className="text-xl font-bold text-green-600">{transactions.length - overdueCount}</p>
              </div>
              <Clock className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Call List for Overdue */}
      {overdueCount > 0 && (
        <Card className="border-red-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2 text-red-600">
              <PhoneCall className="w-5 h-5" />
              Daftar Telpon - Jatuh Tempo
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {Object.values(overdueByCustomer).map((item, idx) => (
                <div 
                  key={idx} 
                  className="flex items-center justify-between p-3 bg-white border border-red-100 rounded-lg"
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{item.customer?.name || 'Tanpa Nama'}</p>
                    <p className="text-sm text-gray-500">
                      {item.transactions.length} transaksi • {formatRupiah(item.totalAmount)}
                    </p>
                  </div>
                  {item.customer?.phone ? (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-green-600 border-green-200 hover:bg-green-50"
                        asChild
                      >
                        <a href={`https://wa.me/${item.customer.phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">
                          <MessageCircle className="w-4 h-4" />
                        </a>
                      </Button>
                      <Button
                        size="sm"
                        className="bg-green-600 hover:bg-green-700"
                        asChild
                      >
                        <a href={`tel:${item.customer.phone}`}>
                          <Phone className="w-4 h-4" />
                        </a>
                      </Button>
                    </div>
                  ) : (
                    <span className="text-xs text-gray-400 italic">No HP belum ada</span>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filter */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-4">
            <Select value={filterCustomer} onValueChange={setFilterCustomer}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Filter Pelanggan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Pelanggan</SelectItem>
                {customers.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Status</SelectItem>
                <SelectItem value="overdue">Jatuh Tempo</SelectItem>
                <SelectItem value="not_overdue">Belum Jatuh Tempo</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Pelanggan</TableHead>
                <TableHead>No. HP</TableHead>
                <TableHead>Tanggal</TableHead>
                <TableHead>Jatuh Tempo</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Dibayar</TableHead>
                <TableHead className="text-right">Sisa</TableHead>
                <TableHead className="text-center">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTransactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-gray-500 py-8">
                    Tidak ada piutang
                  </TableCell>
                </TableRow>
              ) : (
                filteredTransactions.map((t) => {
                  const overdue = isOverdue(t.due_date)
                  const daysOverdue = getDaysOverdue(t.due_date)
                  
                  return (
                    <TableRow 
                      key={t.id} 
                      className={overdue ? 'bg-red-50 hover:bg-red-100' : ''}
                    >
                      <TableCell className="font-medium">{t.invoice_no}</TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{t.customer?.name || '-'}</p>
                          {t.payment_state === 'partial' && (
                            <Badge variant="outline" className="text-xs mt-1">Sebagian</Badge>
                          )}
                          {t.payment_state === 'credit' && (
                            <Badge variant="outline" className="text-xs mt-1">Tempo</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {t.customer?.phone ? (
                          <div className="flex items-center gap-2">
                            <span className="text-sm">{t.customer.phone}</span>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 w-7 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                              asChild
                            >
                              <a href={`tel:${t.customer.phone}`}>
                                <Phone className="w-4 h-4" />
                              </a>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 w-7 p-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                              asChild
                            >
                              <a href={`https://wa.me/${t.customer.phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">
                                <MessageCircle className="w-4 h-4" />
                              </a>
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400 italic">Belum ada</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">{formatDateTime(t.created_at)}</TableCell>
                      <TableCell>
                        {t.due_date ? (
                          <div>
                            <span className={`font-medium ${overdue ? 'text-red-600' : ''}`}>
                              {new Date(t.due_date).toLocaleDateString('id-ID')}
                            </span>
                            {overdue && (
                              <div className="flex items-center gap-1 mt-1">
                                <Badge variant="destructive" className="text-xs">
                                  <AlertTriangle className="w-3 h-3 mr-1" />
                                  Lewat {daysOverdue} hari
                                </Badge>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">{formatRupiah(t.grand_total)}</TableCell>
                      <TableCell className="text-right">{formatRupiah(t.paid_amount)}</TableCell>
                      <TableCell className="text-right">
                        <span className={`font-bold ${overdue ? 'text-red-600' : 'text-red-500'}`}>
                          {formatRupiah(t.remaining_amount)}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-1">
                          {overdue && t.customer?.phone && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-green-600 border-green-200 hover:bg-green-50"
                              asChild
                            >
                              <a href={`tel:${t.customer.phone}`}>
                                <Phone className="w-4 h-4" />
                              </a>
                            </Button>
                          )}
                          <Button size="sm" onClick={() => openPaymentDialog(t)}>
                            <Plus className="w-4 h-4 mr-1" />
                            Bayar
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Payment Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Pembayaran</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="p-3 bg-gray-50 rounded-lg">
              <p className="text-sm text-gray-600">Invoice</p>
              <p className="font-medium">{selectedTransaction?.invoice_no}</p>
              <p className="text-sm text-gray-600 mt-2">Pelanggan</p>
              <p className="font-medium">{selectedTransaction?.customer?.name || '-'}</p>
              {selectedTransaction?.customer?.phone && (
                <>
                  <p className="text-sm text-gray-600 mt-2">No. HP</p>
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{selectedTransaction.customer.phone}</p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7"
                      asChild
                    >
                      <a href={`tel:${selectedTransaction.customer.phone}`}>
                        <Phone className="w-3 h-3 mr-1" />
                        Telpon
                      </a>
                    </Button>
                  </div>
                </>
              )}
              <p className="text-sm text-gray-600 mt-2">Sisa Piutang</p>
              <p className="text-lg font-bold text-red-600">
                {selectedTransaction && formatRupiah(selectedTransaction.remaining_amount)}
              </p>
            </div>
            <div className="space-y-2">
              <Label>Jumlah Bayar</Label>
              <Input
                type="number"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(Number(e.target.value))}
                max={selectedTransaction?.remaining_amount}
              />
            </div>
            <div className="space-y-2">
              <Label>Metode</Label>
              <Select value={paymentMethod} onValueChange={(v: 'cash' | 'transfer') => setPaymentMethod(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Tunai</SelectItem>
                  <SelectItem value="transfer">Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Referensi (opsional)</Label>
              <Input
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="No. referensi transfer, dll"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
            <Button onClick={handlePayment} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Simpan Pembayaran
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
