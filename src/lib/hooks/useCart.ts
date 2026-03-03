'use client'

import { create } from 'zustand'
import type { CartItem, CartState, RoundingStep } from '@/types'
import { roundAmount, calculateRounding, generateId } from '@/utils'

interface CartStore extends CartState {
  addItem: (item: Omit<CartItem, 'id'>) => void
  updateItem: (id: string, updates: Partial<CartItem>) => void
  removeItem: (id: string) => void
  clearCart: () => void
  setCustomer: (customerId?: string, customerName?: string) => void
  setNotes: (notes: string) => void
  applyDiscount: (discountAmount: number) => void
  recalculateTotals: (roundingStep: RoundingStep) => void
  getItemsCount: () => number
  getItemsForTransaction: () => CartItem[]
}

export const useCart = create<CartStore>((set, get) => ({
  items: [],
  customerId: undefined,
  customerName: undefined,
  subtotal: 0,
  discountAmount: 0,
  taxAmount: 0,
  roundingAmount: 0,
  grandTotal: 0,
  notes: undefined,

  addItem: (item) => {
    const id = generateId()
    const newItem: CartItem = { ...item, id } as CartItem
    
    set((state) => {
      // Check if same product/unit combination exists
      const existingIndex = state.items.findIndex(
        (i) => 
          i.itemType === item.itemType &&
          i.productId === item.productId &&
          i.serviceItemId === item.serviceItemId &&
          i.productUnitId === item.productUnitId &&
          i.finalPrice === item.finalPrice
      )

      if (existingIndex >= 0) {
        // Update quantity of existing item
        const updatedItems = [...state.items]
        const existing = updatedItems[existingIndex]
        const newQuantity = existing.quantity + item.quantity
        const newSubtotal = newQuantity * existing.finalPrice
        
        updatedItems[existingIndex] = {
          ...existing,
          quantity: newQuantity,
          quantityBase: newQuantity * existing.conversionToBase,
          subtotal: newSubtotal
        }
        
        const subtotal = updatedItems.reduce((sum, i) => sum + i.subtotal, 0)
        
        return {
          items: updatedItems,
          subtotal,
          grandTotal: subtotal
        }
      }

      // Add new item
      const items = [...state.items, newItem]
      const subtotal = items.reduce((sum, i) => sum + i.subtotal, 0)
      
      return {
        items,
        subtotal,
        grandTotal: subtotal
      }
    })
  },

  updateItem: (id, updates) => {
    set((state) => {
      const items = state.items.map((item) => {
        if (item.id !== id) return item
        
        const updated = { ...item, ...updates }
        
        // Recalculate if quantity or price changed
        if (updates.quantity !== undefined || updates.finalPrice !== undefined) {
          const quantity = updates.quantity ?? item.quantity
          const finalPrice = updates.finalPrice ?? item.finalPrice
          updated.quantity = quantity
          updated.quantityBase = quantity * updated.conversionToBase
          updated.subtotal = quantity * finalPrice
        }
        
        // Check if admin approval is needed
        if (updates.finalPrice !== undefined) {
          updated.requiresAdminApproval = 
            (item.minPricePerSell !== undefined && updates.finalPrice < item.minPricePerSell) ||
            (item.minMarginPercent !== undefined && item.listPrice > 0 &&
              ((updates.finalPrice - item.listPrice) / item.listPrice) * 100 < -item.minMarginPercent)
        }
        
        return updated
      })
      
      const subtotal = items.reduce((sum, i) => sum + i.subtotal, 0)
      
      return {
        items,
        subtotal,
        grandTotal: subtotal - state.discountAmount
      }
    })
  },

  removeItem: (id) => {
    set((state) => {
      const items = state.items.filter((item) => item.id !== id)
      const subtotal = items.reduce((sum, i) => sum + i.subtotal, 0)
      
      return {
        items,
        subtotal,
        grandTotal: subtotal - state.discountAmount
      }
    })
  },

  clearCart: () => {
    set({
      items: [],
      customerId: undefined,
      customerName: undefined,
      subtotal: 0,
      discountAmount: 0,
      taxAmount: 0,
      roundingAmount: 0,
      grandTotal: 0,
      notes: undefined
    })
  },

  setCustomer: (customerId, customerName) => {
    set({ customerId, customerName })
  },

  setNotes: (notes) => {
    set({ notes })
  },

  applyDiscount: (discountAmount) => {
    set((state) => {
      const grandTotal = state.subtotal - discountAmount
      return { discountAmount, grandTotal }
    })
  },

  recalculateTotals: (roundingStep) => {
    set((state) => {
      const subtotal = state.items.reduce((sum, i) => sum + i.subtotal, 0)
      const totalBeforeRounding = subtotal - state.discountAmount
      const roundingAmount = calculateRounding(totalBeforeRounding, roundingStep)
      const grandTotal = roundAmount(totalBeforeRounding, roundingStep)
      
      return {
        subtotal,
        roundingAmount,
        grandTotal
      }
    })
  },

  getItemsCount: () => {
    return get().items.length
  },

  getItemsForTransaction: () => {
    return get().items
  }
}))

// Selector hooks for performance
export const useCartItems = () => useCart((state) => state.items)
export const useCartTotals = () => useCart((state) => ({
  subtotal: state.subtotal,
  discountAmount: state.discountAmount,
  taxAmount: state.taxAmount,
  roundingAmount: state.roundingAmount,
  grandTotal: state.grandTotal
}))
export const useCartCustomer = () => useCart((state) => ({
  customerId: state.customerId,
  customerName: state.customerName
}))
