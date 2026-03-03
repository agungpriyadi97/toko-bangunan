'use client'

import { useCart, useCartItems, useCartTotals, useCartCustomer } from '@/lib/hooks/useCart'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { 
  ShoppingCart, 
  Trash2, 
  User, 
  Tag,
  Receipt
} from 'lucide-react'
import { formatCurrency } from '@/lib/utils'
import { CartItem } from './CartItem'
import type { RoundingStep } from '@/types'

interface CartProps {
  onCheckout: () => void
  roundingStep: RoundingStep
}

export function Cart({ onCheckout, roundingStep }: CartProps) {
  const items = useCartItems()
  const totals = useCartTotals()
  const { customerId, customerName } = useCartCustomer()
  const { clearCart, recalculateTotals } = useCart()
  
  // Recalculate totals when rounding step changes
  const finalGrandTotal = roundingStep === 'none' 
    ? totals.subtotal - totals.discountAmount
    : Math.round((totals.subtotal - totals.discountAmount) / parseInt(roundingStep)) * parseInt(roundingStep)
  const roundingAmount = finalGrandTotal - (totals.subtotal - totals.discountAmount)

  const isEmpty = items.length === 0

  return (
    <div className="flex flex-col h-full bg-white border-l">
      {/* Header */}
      <div className="p-4 border-b">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            <span className="font-semibold">Keranjang</span>
            {!isEmpty && (
              <Badge variant="secondary">{items.length} item</Badge>
            )}
          </div>
          {!isEmpty && (
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => clearCart()}
              className="text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Kosongkan
            </Button>
          )}
        </div>
      </div>

      {/* Customer info */}
      {customerName && (
        <div className="px-4 py-2 bg-slate-50 border-b">
          <div className="flex items-center gap-2 text-sm">
            <User className="h-4 w-4 text-muted-foreground" />
            <span>{customerName}</span>
          </div>
        </div>
      )}

      {/* Items */}
      <ScrollArea className="flex-1">
        {isEmpty ? (
          <div className="flex flex-col items-center justify-center h-full text-muted-foreground p-8">
            <ShoppingCart className="h-12 w-12 mb-4 opacity-50" />
            <p className="text-center">Keranjang kosong</p>
            <p className="text-sm text-center mt-1">
              Cari dan tambahkan produk atau jasa
            </p>
          </div>
        ) : (
          <div className="p-4 space-y-3">
            {items.map((item) => (
              <CartItem key={item.id} item={item} />
            ))}
          </div>
        )}
      </ScrollArea>

      {/* Totals */}
      {!isEmpty && (
        <div className="border-t">
          <div className="p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatCurrency(totals.subtotal)}</span>
            </div>
            
            {totals.discountAmount > 0 && (
              <div className="flex justify-between text-sm text-red-600">
                <span>Diskon</span>
                <span>-{formatCurrency(totals.discountAmount)}</span>
              </div>
            )}
            
            {roundingAmount !== 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Pembulatan</span>
                <span>{formatCurrency(roundingAmount)}</span>
              </div>
            )}
            
            <Separator />
            
            <div className="flex justify-between font-semibold text-lg">
              <span>Total</span>
              <span className="text-emerald-600">{formatCurrency(finalGrandTotal)}</span>
            </div>
          </div>

          {/* Checkout button */}
          <div className="p-4 pt-0">
            <Button
              className="w-full h-12 text-lg gap-2"
              onClick={onCheckout}
            >
              <Receipt className="h-5 w-5" />
              Bayar {formatCurrency(finalGrandTotal)}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
