'use client'

import { useEffect, useState, use } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Loader2, Printer, ArrowLeft, ExternalLink } from 'lucide-react'
import { formatRupiah, formatDateTime, getStatusColor, getStatusLabel, formatNumber } from '@/lib/utils'
import type { Transaction, TransactionItem, TransactionPayment, Customer, Product, ServiceItem, Unit, Profile } from '@/lib/supabase/types'

interface TransactionDetail extends Transaction {
  customer?: Customer
  cashier: Profile
  items: (TransactionItem & {
    product?: Product
    service_item?: ServiceItem
    sell_unit?: Unit
  })[]
  payments: TransactionPayment[]
  transfer_reference?: string
  transfer_proof_url?: string
}

export default function TransactionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  const [transaction, setTransaction] = useState<TransactionDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const supabase = createClient()

  useEffect(() => {
    const fetchTransaction = async () => {
      const { data } = await supabase
        .from('transactions')
        .select(`
          *,
          customer:customers(*),
          cashier:profiles!transactions_cashier_id_fkey(*),
          items:transaction_items(
            *,
            product:products(*),
            service_item:service_items(*),
            sell_unit:units(*)
          ),
          payments:transaction_payments(*)
        `)
        .eq('id', resolvedParams.id)
        .single()
      
      setTransaction(data as TransactionDetail)
      setLoading(false)
    }

    fetchTransaction()
  }, [resolvedParams.id, supabase])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  if (!transaction) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Transaksi tidak ditemukan</p>
        <Button asChild className="mt-4">
          <a href="/dashboard/cashier/transactions">Kembali</a>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" asChild>
            <a href="/dashboard/cashier/transactions">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Kembali
            </a>
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{transaction.invoice_no}</h1>
            <p className="text-gray-600">{formatDateTime(transaction.created_at)}</p>
          </div>
        </div>
        <Button asChild>
          <a href={`/dashboard/cashier/receipt/${transaction.id}`} target="_blank">
            <Printer className="w-4 h-4 mr-2" />
            Cetak Struk
          </a>
        </Button>
      </div>

      {/* Status */}
      <div className="flex gap-4">
        <Badge className={getStatusColor(transaction.payment_state)}>
          {getStatusLabel(transaction.payment_state)}
        </Badge>
        <Badge variant="outline">
          {transaction.payment_method === 'cash' ? 'Tunai' : 'Transfer'}
        </Badge>
      </div>

      {/* Info */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Kasir</p>
            <p className="font-medium">{transaction.cashier?.full_name || '-'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Pelanggan</p>
            <p className="font-medium">{transaction.customer?.name || '-'}</p>
          </CardContent>
        </Card>
      </div>

      {/* Transfer Proof */}
      {transaction.payment_method === 'transfer' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Detail Transfer</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {transaction.transfer_reference && (
              <div>
                <p className="text-sm text-gray-600">Referensi Transfer</p>
                <p className="font-medium">{transaction.transfer_reference}</p>
              </div>
            )}
            
            {transaction.transfer_proof_url ? (
              <div>
                <p className="text-sm text-gray-600 mb-2">Bukti Transfer</p>
                <div className="relative inline-block">
                  <img
                    src={transaction.transfer_proof_url}
                    alt="Bukti Transfer"
                    className="max-w-full h-48 object-contain rounded-lg border cursor-pointer hover:opacity-90 transition-opacity"
                    onClick={() => window.open(transaction.transfer_proof_url, '_blank')}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="absolute bottom-2 right-2"
                    onClick={() => window.open(transaction.transfer_proof_url, '_blank')}
                  >
                    <ExternalLink className="w-4 h-4 mr-1" />
                    Lihat Full
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-sm text-gray-500 italic">
                Tidak ada bukti transfer yang diupload
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Items */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Item</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {transaction.items.map((item) => (
              <div key={item.id} className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-medium">
                      {item.product?.name || item.service_item?.name || 'Unknown'}
                    </p>
                    <p className="text-sm text-gray-500">
                      {formatNumber(item.qty_input)} {item.sell_unit?.code || 'unit'}
                      {item.conversion_to_base > 0 && item.conversion_to_base !== 1 && (
                        <span className="text-xs ml-1">
                          ({formatNumber(item.qty_base)} base)
                        </span>
                      )}
                    </p>
                    {item.override_reason && (
                      <Badge variant="destructive" className="mt-1">
                        Override: {item.override_reason}
                      </Badge>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-500">
                      {formatRupiah(item.unit_price_final)} × {formatNumber(item.qty_input)}
                    </p>
                    <p className="font-medium">{formatRupiah(item.subtotal)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          
          <Separator />
          
          <div className="p-4 space-y-2">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatRupiah(transaction.subtotal)}</span>
            </div>
            {transaction.rounding_adjustment !== 0 && (
              <div className="flex justify-between text-sm">
                <span>Pembulatan</span>
                <span>{formatRupiah(transaction.rounding_adjustment)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold">
              <span>Total</span>
              <span className="text-primary">{formatRupiah(transaction.grand_total)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Payments */}
      {transaction.payments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Riwayat Pembayaran</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              {transaction.payments.map((payment, index) => (
                <div key={payment.id} className="p-4 flex justify-between">
                  <div>
                    <p className="font-medium">{formatRupiah(payment.amount)}</p>
                    <p className="text-sm text-gray-500">
                      {payment.method === 'cash' ? 'Tunai' : 'Transfer'}
                      {' • '}{formatDateTime(payment.paid_at)}
                    </p>
                    {payment.reference && (
                      <p className="text-xs text-gray-400">Ref: {payment.reference}</p>
                    )}
                  </div>
                  {index === 0 && (
                    <Badge variant="outline">Pembayaran Awal</Badge>
                  )}
                </div>
              ))}
            </div>
            {transaction.remaining_amount > 0 && (
              <div className="p-4 bg-yellow-50 flex justify-between">
                <span className="font-medium">Sisa Piutang</span>
                <span className="font-bold text-yellow-700">
                  {formatRupiah(transaction.remaining_amount)}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {transaction.notes && (
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Catatan</p>
            <p>{transaction.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
