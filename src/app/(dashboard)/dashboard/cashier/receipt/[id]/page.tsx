'use client'

import { useEffect, useState, use } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Loader2, Printer } from 'lucide-react'
import { formatRupiah, formatDateTime, formatNumber } from '@/lib/utils'
import type { Transaction, TransactionItem, Customer, Profile, Unit, PriceTier } from '@/lib/supabase/types'

interface ReceiptData extends Transaction {
  customer?: Customer
  cashier: Profile
  items: (TransactionItem & {
    product?: { name: string }
    service_item?: { name: string }
    sell_unit?: Unit
    applied_tier?: PriceTier
  })[]
  transfer_reference?: string | null
  transfer_proof_url?: string | null
}

export default function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  const [transaction, setTransaction] = useState<ReceiptData | null>(null)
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
            product:products(name),
            service_item:service_items(name),
            sell_unit:units(*),
            applied_tier:price_tiers(*)
          )
        `)
        .eq('id', resolvedParams.id)
        .single()
      
      setTransaction(data as ReceiptData)
      setLoading(false)
    }

    fetchTransaction()
  }, [resolvedParams.id, supabase])

  const handlePrint = () => {
    window.print()
  }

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
      </div>
    )
  }

  const storeName = process.env.NEXT_PUBLIC_APP_NAME || 'Toko Material'

  return (
    <>
      {/* Print Button - Hidden when printing */}
      <div className="print:hidden p-4 flex justify-center gap-4">
        <Button onClick={handlePrint}>
          <Printer className="w-4 h-4 mr-2" />
          Cetak Struk
        </Button>
        <Button variant="outline" onClick={() => window.close()}>
          Tutup
        </Button>
      </div>

      {/* Receipt - 58mm width = ~220px, using max-w-[220px] or just styling for thermal */}
      <div className="receipt-container max-w-[280px] mx-auto bg-white p-4 font-mono text-sm">
        {/* Header */}
        <div className="text-center border-b border-dashed border-gray-400 pb-3 mb-3">
          <h1 className="font-bold text-base">{storeName}</h1>
          <p className="text-xs text-gray-600">Jl. Contoh Alamat No. 123</p>
          <p className="text-xs text-gray-600">Telp: 021-12345678</p>
        </div>

        {/* Invoice Info */}
        <div className="mb-3 text-xs">
          <div className="flex justify-between">
            <span>No:</span>
            <span className="font-bold">{transaction.invoice_no}</span>
          </div>
          <div className="flex justify-between">
            <span>Tanggal:</span>
            <span>{formatDateTime(transaction.created_at)}</span>
          </div>
          <div className="flex justify-between">
            <span>Kasir:</span>
            <span>{transaction.cashier?.full_name || '-'}</span>
          </div>
          {transaction.customer && (
            <div className="flex justify-between">
              <span>Pelanggan:</span>
              <span>{transaction.customer.name}</span>
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="border-t border-dashed border-gray-400 my-2"></div>

        {/* Items */}
        <div className="mb-3">
          {transaction.items.map((item, index) => (
            <div key={index} className="mb-2">
              <div className="font-medium text-xs">
                {item.product?.name || item.service_item?.name || 'Unknown'}
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-600">
                  {formatNumber(item.qty_input)} {item.sell_unit?.code || 'unit'}
                  {item.applied_tier_id && (
                    <span className="text-green-600 ml-1">[GROSIR]</span>
                  )}
                  {item.override_approved_by && (
                    <span className="text-orange-600 ml-1">[OVR]</span>
                  )}
                </span>
                <span>{formatRupiah(item.subtotal)}</span>
              </div>
              <div className="text-xs text-gray-500">
                @ {formatRupiah(item.unit_price_final)}
              </div>
            </div>
          ))}
        </div>

        {/* Divider */}
        <div className="border-t border-dashed border-gray-400 my-2"></div>

        {/* Totals */}
        <div className="text-xs space-y-1">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatRupiah(transaction.subtotal)}</span>
          </div>
          {transaction.rounding_adjustment !== 0 && (
            <div className="flex justify-between">
              <span>Pembulatan</span>
              <span>{formatRupiah(transaction.rounding_adjustment)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-base border-t border-dashed border-gray-400 pt-1 mt-1">
            <span>TOTAL</span>
            <span>{formatRupiah(transaction.grand_total)}</span>
          </div>

          {/* Payment Info */}
          <div className="border-t border-dashed border-gray-400 mt-2 pt-2">
            <div className="flex justify-between">
              <span>Metode:</span>
              <span>{transaction.payment_method === 'cash' ? 'Tunai' : 'Transfer'}</span>
            </div>
            <div className="flex justify-between">
              <span>Status:</span>
              <span className={
                transaction.payment_state === 'paid' ? 'text-green-600' :
                transaction.payment_state === 'partial' ? 'text-yellow-600' : 'text-red-600'
              }>
                {transaction.payment_state === 'paid' ? 'LUNAS' :
                 transaction.payment_state === 'partial' ? 'SEBAGIAN' : 'TEMPO'}
              </span>
            </div>
            
            {transaction.payment_method === 'transfer' && transaction.transfer_reference && (
              <div className="flex justify-between text-xs">
                <span>Ref Transfer:</span>
                <span>{transaction.transfer_reference}</span>
              </div>
            )}
            
            {transaction.payment_method === 'cash' && transaction.cash_received && (
              <>
                <div className="flex justify-between">
                  <span>Diterima:</span>
                  <span>{formatRupiah(transaction.cash_received)}</span>
                </div>
                {transaction.change_amount > 0 && (
                  <div className="flex justify-between font-bold">
                    <span>Kembalian:</span>
                    <span>{formatRupiah(transaction.change_amount)}</span>
                  </div>
                )}
              </>
            )}

            {transaction.remaining_amount > 0 && (
              <div className="flex justify-between text-red-600">
                <span>Sisa Piutang:</span>
                <span>{formatRupiah(transaction.remaining_amount)}</span>
              </div>
            )}
            
            {transaction.due_date && (
              <div className="flex justify-between text-red-600">
                <span>Jatuh Tempo:</span>
                <span>{new Date(transaction.due_date).toLocaleDateString('id-ID')}</span>
              </div>
            )}
          </div>
        </div>

        {/* Notes */}
        {transaction.notes && (
          <div className="mt-2 text-xs border-t border-dashed border-gray-400 pt-2">
            <span className="text-gray-600">Catatan: {transaction.notes}</span>
          </div>
        )}

        {/* Footer */}
        <div className="text-center mt-4 pt-2 border-t border-dashed border-gray-400">
          <p className="text-xs">Terima kasih atas kunjungan Anda</p>
          <p className="text-xs text-gray-500">Barang yang sudah dibeli tidak dapat ditukar/dikembalikan</p>
        </div>

        {/* Barcode-like line */}
        <div className="mt-4 flex justify-center">
          <div className="w-full h-8 bg-black opacity-75 rounded"></div>
        </div>
      </div>

      {/* Print Styles */}
      <style jsx global>{`
        @media print {
          body {
            margin: 0;
            padding: 0;
            background: white;
          }
          
          .print\\:hidden {
            display: none !important;
          }
          
          .receipt-container {
            max-width: 58mm !important;
            padding: 2mm !important;
            margin: 0 auto !important;
            font-size: 10px !important;
          }
          
          .receipt-container * {
            font-family: 'Courier New', monospace !important;
          }
        }
      `}</style>
    </>
  )
}
