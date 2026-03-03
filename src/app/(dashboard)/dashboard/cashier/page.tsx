'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetFooter } from '@/components/ui/sheet'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { 
  Loader2, Search, ShoppingCart, Plus, Minus, Trash2, 
  CreditCard, Banknote, Clock, AlertCircle, Check, Package, Wrench,
  Percent, DollarSign, X, Upload, Layers
} from 'lucide-react'
import { formatRupiah, formatNumber, cn } from '@/lib/utils'
import { v4 as uuidv4 } from 'uuid'
import type { Product, ProductUnit, Unit, Inventory, ServiceItem, Customer, ProductVariant } from '@/lib/supabase/types'
import type { CartItem, DiscountType, TransactionResult } from '@/types'
import bcrypt from 'bcryptjs'

// Extended interface for product units with variant info
interface ProductUnitWithVariant extends ProductUnit {
  sell_unit: Unit
  variant?: ProductVariant
}

// Extended interface for inventory with variant info
interface InventoryWithVariant extends Inventory {
  variant?: ProductVariant
}

interface ProductWithDetails extends Product {
  product_units: ProductUnitWithVariant[]
  variants: ProductVariant[]
  inventory: InventoryWithVariant[] // Changed to array for variant-specific inventory
  base_stock_unit: Unit
}

// Helper to calculate discount
function calculateDiscount(subtotal: number, discountType: DiscountType, discountValue: number): { discountAmount: number; finalSubtotal: number } {
  let discountAmount = 0
  
  if (discountType === 'percent') {
    discountAmount = subtotal * (discountValue / 100)
  } else if (discountType === 'fixed') {
    discountAmount = discountValue
  }
  
  // Ensure discount doesn't exceed subtotal
  discountAmount = Math.min(discountAmount, subtotal)
  
  return {
    discountAmount,
    finalSubtotal: subtotal - discountAmount
  }
}

export default function CashierPOSPage() {
  const [products, setProducts] = useState<ProductWithDetails[]>([])
  const [services, setServices] = useState<ServiceItem[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState<CartItem[]>([])
  const [customerId, setCustomerId] = useState<string>('')
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [customerAddress, setCustomerAddress] = useState('')
  const [customerSearch, setCustomerSearch] = useState('')
  const [customerPopoverOpen, setCustomerPopoverOpen] = useState(false)
  const [notes, setNotes] = useState('')
  const [idempotencyKey, setIdempotencyKey] = useState(() => uuidv4())
  
  // Variant selection dialog state
  const [variantDialogOpen, setVariantDialogOpen] = useState(false)
  const [selectedProductForVariant, setSelectedProductForVariant] = useState<ProductWithDetails | null>(null)
  
  // Payment state
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'transfer'>('cash')
  const [paymentState, setPaymentState] = useState<'paid' | 'partial' | 'credit'>('paid')
  const [paidAmount, setPaidAmount] = useState(0)
  const [cashReceived, setCashReceived] = useState<number | null>(null)
  const [transferReference, setTransferReference] = useState('')
  const [transferProofUrl, setTransferProofUrl] = useState('')
  const [uploadingProof, setUploadingProof] = useState(false)
  const [dueDate, setDueDate] = useState('')
  const [submitting, setSubmitting] = useState(false)
  
  // PIN dialog
  const [pinDialogOpen, setPinDialogOpen] = useState(false)
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState('')
  const [pendingItemIndex, setPendingItemIndex] = useState<number | null>(null)
  const [overrideReason, setOverrideReason] = useState('')
  const [pendingPrice, setPendingPrice] = useState<number>(0)
  
  // Transaction result
  const [resultDialogOpen, setResultDialogOpen] = useState(false)
  const [transactionResult, setTransactionResult] = useState<TransactionResult | null>(null)
  
  const supabase = createClient()

  const fetchData = async () => {
    setLoading(true)
    
    // Fetch products with variants, variant-specific inventory, and variant-specific pricing
    const { data: productsData } = await supabase
      .from('products')
      .select(`
        *,
        product_units(
          *,
          sell_unit:units(*),
          variant:product_variants(*)
        ),
        variants:product_variants!product_variants_product_id_fkey(*),
        inventory:inventories(*, variant:product_variants(*)),
        base_stock_unit:units!products_base_stock_unit_id_fkey(*)
      `)
      .eq('is_active', true)
      .order('name')
    setProducts(productsData || [])

    const { data: servicesData } = await supabase
      .from('service_items')
      .select('*')
      .eq('is_active', true)
    setServices(servicesData || [])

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

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.sku?.toLowerCase().includes(search.toLowerCase()) ?? false) ||
      (p.barcode?.includes(search) ?? false) ||
      // Also search in variant names and SKUs
      p.variants?.some(v => 
        v.variant_name.toLowerCase().includes(search.toLowerCase()) ||
        (v.sku?.toLowerCase().includes(search.toLowerCase()) ?? false) ||
        (v.barcode?.includes(search) ?? false)
      )
    return matchesSearch
  })

  // Get stock for a specific variant (or base product if no variant)
  const getStockForVariant = (product: ProductWithDetails, variantId?: string | null): number => {
    if (variantId) {
      // Get variant-specific inventory
      const variantInventory = product.inventory?.find(inv => inv.variant_id === variantId)
      return variantInventory?.stock_base || 0
    } else {
      // Get base product inventory (no variant)
      const baseInventory = product.inventory?.find(inv => !inv.variant_id)
      return baseInventory?.stock_base || 0
    }
  }

  // Get default unit for a product variant
  const getDefaultUnitForVariant = (product: ProductWithDetails, variantId?: string | null): ProductUnitWithVariant | undefined => {
    if (variantId) {
      // Find unit for this specific variant
      const variantUnit = product.product_units.find(u => u.variant_id === variantId && u.is_default)
      if (variantUnit) return variantUnit
      // Fallback to any unit for this variant
      const anyVariantUnit = product.product_units.find(u => u.variant_id === variantId)
      if (anyVariantUnit) return anyVariantUnit
    }
    // Fallback to default unit (no variant)
    return product.product_units.find(u => u.is_default && !u.variant_id) || product.product_units[0]
  }

  // Check if product has variants
  const hasVariants = (product: ProductWithDetails): boolean => {
    return product.variants && product.variants.length > 0
  }

  // Handle product click - show variant dialog if product has variants
  const handleProductClick = (product: ProductWithDetails) => {
    if (hasVariants(product)) {
      // Show variant selection dialog
      setSelectedProductForVariant(product)
      setVariantDialogOpen(true)
    } else {
      // Add directly to cart (no variants)
      addToCart(product, null)
    }
  }

  // Add variant to cart
  const addVariantToCart = (product: ProductWithDetails, variant: ProductVariant) => {
    addToCart(product, variant.id, variant.variant_name, variant.sku)
    setVariantDialogOpen(false)
    setSelectedProductForVariant(null)
  }

  const addToCart = (
    product: ProductWithDetails, 
    variantId?: string | null,
    variantName?: string,
    variantSku?: string
  ) => {
    const defaultUnit = getDefaultUnitForVariant(product, variantId)
    if (!defaultUnit) return

    const stock = getStockForVariant(product, variantId)
    
    // Check if same product+variant+unit already in cart
    const existingIndex = cart.findIndex(
      c => c.product_id === product.id && 
           c.variant_id === variantId &&
           c.sell_unit_id === defaultUnit.sell_unit_id
    )

    if (existingIndex >= 0) {
      updateQuantity(existingIndex, cart[existingIndex].qty_input + 1)
    } else {
      // Build display name: "Product Name" or "Product Name - Variant"
      const displayName = variantName 
        ? `${product.name} - ${variantName}`
        : product.name

      const newItem: CartItem = {
        id: uuidv4(),
        item_type: 'product',
        product_id: product.id,
        variant_id: variantId || undefined,
        sell_unit_id: defaultUnit.sell_unit_id,
        qty_input: 1,
        unit_price_final: null,
        price_mode: 'auto',
        discount_type: 'none',
        discount_value: 0,
        product_name: product.name,
        variant_name: variantName,
        variant_sku: variantSku,
        unit_name: defaultUnit.sell_unit?.name || defaultUnit.sell_unit_id,
        conversion_to_base: defaultUnit.conversion_to_base,
        list_price: defaultUnit.list_price_per_sell,
        recommended_price: defaultUnit.list_price_per_sell,
        min_allowed_price: defaultUnit.min_price_per_sell || undefined,
        stock_base: stock,
        qty_base: defaultUnit.conversion_to_base
      }
      setCart([...cart, newItem])
    }
  }

  const addServiceToCart = (service: ServiceItem) => {
    const existingIndex = cart.findIndex(c => c.service_item_id === service.id)

    if (existingIndex >= 0) {
      updateQuantity(existingIndex, cart[existingIndex].qty_input + 1)
    } else {
      const newItem: CartItem = {
        id: uuidv4(),
        item_type: 'service',
        service_item_id: service.id,
        qty_input: 1,
        unit_price_final: null,
        price_mode: 'auto',
        discount_type: 'none',
        discount_value: 0,
        service_name: service.name,
        list_price: service.default_price,
        recommended_price: service.default_price
      }
      setCart([...cart, newItem])
    }
  }

  const updateQuantity = (index: number, qty: number) => {
    if (qty <= 0) {
      removeItem(index)
      return
    }

    const updated = [...cart]
    updated[index] = { ...updated[index], qty_input: qty }
    
    if (updated[index].conversion_to_base) {
      updated[index].qty_base = qty * updated[index].conversion_to_base
    }
    
    setCart(updated)
  }

  const updatePrice = (index: number, price: number) => {
    const item = cart[index]
    const minPrice = item.min_allowed_price
    
    if (minPrice && price < minPrice) {
      setPendingItemIndex(index)
      setPendingPrice(price)
      setPinDialogOpen(true)
      return
    }

    const updated = [...cart]
    updated[index] = { 
      ...updated[index], 
      unit_price_final: price, 
      price_mode: 'manual' 
    }
    setCart(updated)
  }

  const updateDiscount = (index: number, discountType: DiscountType, discountValue: number) => {
    const updated = [...cart]
    updated[index] = { 
      ...updated[index], 
      discount_type: discountType,
      discount_value: discountType === 'none' ? 0 : discountValue
    }
    setCart(updated)
  }

  const removeItem = (index: number) => {
    setCart(cart.filter((_, i) => i !== index))
  }

  const calculateItemSubtotal = (item: CartItem): { subtotal: number; discountAmount: number; finalSubtotal: number } => {
    const price = item.unit_price_final ?? item.recommended_price ?? 0
    const subtotal = item.qty_input * price
    const { discountAmount, finalSubtotal } = calculateDiscount(subtotal, item.discount_type, item.discount_value)
    return { subtotal, discountAmount, finalSubtotal }
  }

  const calculateCartTotals = (): { subtotal: number; totalDiscount: number; grandTotal: number } => {
    let subtotal = 0
    let totalDiscount = 0
    
    for (const item of cart) {
      const price = item.unit_price_final ?? item.recommended_price ?? 0
      const itemSubtotal = item.qty_input * price
      const { discountAmount } = calculateDiscount(itemSubtotal, item.discount_type, item.discount_value)
      
      subtotal += itemSubtotal
      totalDiscount += discountAmount
    }
    
    return {
      subtotal,
      totalDiscount,
      grandTotal: subtotal - totalDiscount
    }
  }

  const { subtotal, totalDiscount, grandTotal } = calculateCartTotals()

  const openPaymentDialog = () => {
    if (cart.length === 0) {
      alert('Keranjang kosong')
      return
    }

    for (const item of cart) {
      if (item.item_type === 'product' && item.stock_base !== undefined) {
        if (item.qty_base && item.qty_base > item.stock_base) {
          const displayName = item.variant_name 
            ? `${item.product_name} - ${item.variant_name}`
            : item.product_name
          alert(`Stok tidak mencukupi untuk ${displayName}`)
          return
        }
      }
    }

    setPaymentState('paid')
    setPaymentMethod('cash')
    setPaidAmount(grandTotal)
    setCashReceived(null)
    setTransferReference('')
    setTransferProofUrl('')
    setDueDate('')
    setPaymentDialogOpen(true)
  }

  const handleUploadProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadingProof(true)
    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      })

      const data = await response.json()
      if (data.error) {
        throw new Error(data.error)
      }

      setTransferProofUrl(data.url)
    } catch (error) {
      console.error('Upload error:', error)
      alert('Gagal upload gambar. Coba lagi.')
    } finally {
      setUploadingProof(false)
    }
  }

  const handlePayment = async () => {
    // Validation for partial payment
    if (paymentState === 'partial') {
      if (paidAmount <= 0) {
        alert('Masukkan jumlah bayar')
        return
      }
      if (paidAmount >= grandTotal) {
        alert('Jumlah bayar harus kurang dari total untuk pembayaran sebagian')
        return
      }
    }

    // Validation for cash payment - cash received must be >= amount to pay
    const amountToPay = paymentState === 'paid' ? grandTotal : paidAmount
    
    if (paymentMethod === 'cash' && paymentState !== 'credit') {
      if (cashReceived === null || cashReceived < amountToPay) {
        alert(`Uang diterima kurang. Minimal: ${formatRupiah(amountToPay)}`)
        return
      }
    }

    setSubmitting(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Sesi login telah berakhir. Silakan login kembali.')

      const items = cart.map(item => {
        const { discountAmount, finalSubtotal } = calculateItemSubtotal(item)
        return {
          item_type: item.item_type,
          product_id: item.product_id || null,
          variant_id: item.variant_id || null, // Include variant_id
          service_item_id: item.service_item_id || null,
          sell_unit_id: item.sell_unit_id || null,
          qty_input: item.qty_input,
          unit_price_final: item.unit_price_final ?? item.recommended_price ?? 0,
          price_mode: item.price_mode,
          override_reason: item.override_reason || null,
          admin_pin: item.admin_pin || null,
          discount_type: item.discount_type,
          discount_value: item.discount_value,
          discount_amount: discountAmount
        }
      })

      const { data, error } = await supabase.rpc('create_material_transaction', {
        p_idem_key: idempotencyKey,
        p_cashier_id: user.id,
        p_customer_id: customerId === 'new' ? null : customerId || null,
        p_customer_name: customerId === 'new' ? customerName : null,
        p_customer_phone: customerPhone || null,
        p_customer_address: customerAddress || null,
        p_items: items,
        p_payment_method: paymentMethod,
        p_payment_state: paymentState,
        p_paid_amount: paymentState === 'paid' ? grandTotal : paidAmount,
        p_cash_received: paymentMethod === 'cash' ? cashReceived : null,
        p_due_date: paymentState !== 'paid' ? dueDate || null : null,
        p_notes: notes || null,
        p_transfer_reference: paymentMethod === 'transfer' ? transferReference || null : null,
        p_transfer_proof_url: paymentMethod === 'transfer' ? transferProofUrl || null : null
      })

      if (error) {
        // Extract error message from Supabase error
        let errorMessage = 'Terjadi kesalahan saat memproses transaksi'

        if (error.message) {
          // Clean up the error message
          errorMessage = error.message
            .replace(/^PostgresError:\s*/i, '')
            .replace(/^ERROR:\s*/i, '')
        }

        throw new Error(errorMessage)
      }

      setTransactionResult(data as TransactionResult)
      setPaymentDialogOpen(false)
      setResultDialogOpen(true)

      setCart([])
      setCustomerId('')
      setCustomerName('')
      setCustomerPhone('')
      setCustomerAddress('')
      setCustomerSearch('')
      setNotes('')
      setIdempotencyKey(uuidv4())
    } catch (error: unknown) {
      console.error('Transaction error:', error)

      // Show detailed error message
      let errorMessage = 'Terjadi kesalahan saat memproses transaksi'

      if (error instanceof Error) {
        errorMessage = error.message
      } else if (typeof error === 'object' && error !== null && 'message' in error) {
        errorMessage = String((error as { message: unknown }).message)
      }

      alert(errorMessage)
    } finally {
      setSubmitting(false)
    }
  }

  const handlePinSubmit = async () => {
    setPinError('')
    
    try {
      const { data: settings } = await supabase
        .from('settings')
        .select('value')
        .eq('key', 'admin_pin_hash')
        .single()

      if (!settings) {
        setPinError('PIN admin belum dikonfigurasi')
        return
      }

      const valid = await bcrypt.compare(pinInput, settings.value)
      
      if (!valid) {
        setPinError('PIN salah')
        return
      }

      if (pendingItemIndex !== null) {
        const updated = [...cart]
        const item = cart[pendingItemIndex]
        updated[pendingItemIndex] = {
          ...updated[pendingItemIndex],
          unit_price_final: pendingPrice,
          price_mode: 'manual',
          override_reason: overrideReason || 'Override harga',
          admin_pin: pinInput
        }
        setCart(updated)
      }

      setPinDialogOpen(false)
      setPinInput('')
      setOverrideReason('')
      setPendingItemIndex(null)
      setPendingPrice(0)
    } catch (error) {
      console.error('PIN verification error:', error)
      setPinError('Terjadi kesalahan')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-[calc(100vh-56px-5rem)] md:h-[calc(100vh-56px-2rem)] lg:h-[calc(100vh-56px-3rem)] lg:flex-row gap-3 md:gap-4">
      {/* Product List */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <Tabs defaultValue="products" className="flex flex-col h-full">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 pb-3 sm:pb-4">
            <TabsList className="flex-shrink-0 self-start">
              <TabsTrigger value="products" className="text-xs sm:text-sm px-2 sm:px-4">
                <Package className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Produk</span>
              </TabsTrigger>
              <TabsTrigger value="services" className="text-xs sm:text-sm px-2 sm:px-4">
                <Wrench className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Jasa</span>
              </TabsTrigger>
            </TabsList>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Cari produk, SKU, barcode..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-9 sm:h-10 text-sm"
              />
            </div>
          </div>

          <TabsContent value="products" className="flex-1 min-h-0 mt-0">
            <ScrollArea className="h-full -mx-3 px-3 sm:mx-0 sm:px-0">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-3 pr-0 sm:pr-4">
                {filteredProducts.map(product => {
                  const hasVar = hasVariants(product)
                  // For products without variants, show base inventory
                  const baseStock = getStockForVariant(product, null)
                  const defaultUnit = getDefaultUnitForVariant(product, null)
                  const lowStock = baseStock < 10
                  
                  return (
                    <Card 
                      key={product.id} 
                      className={`cursor-pointer hover:shadow-md transition-all active:scale-[0.98] ${lowStock && !hasVar ? 'border-red-200' : ''}`}
                      onClick={() => handleProductClick(product)}
                    >
                      <CardContent className="p-2 sm:p-3">
                        <div className="flex items-start justify-between gap-1">
                          <p className="font-medium text-xs sm:text-sm truncate flex-1">{product.name}</p>
                          {hasVar && (
                            <Badge variant="secondary" className="text-xs flex-shrink-0">
                              <Layers className="w-3 h-3 mr-1" />
                              {product.variants.length}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 truncate">
                          {product.sku && `SKU: ${product.sku}`}
                        </p>
                        
                        {hasVar ? (
                          // Show "Pilih Varian" for products with variants
                          <div className="mt-2">
                            <p className="text-xs text-gray-600 italic">Pilih varian...</p>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {product.variants.slice(0, 3).map(v => (
                                <Badge key={v.id} variant="outline" className="text-xs">
                                  {v.variant_name}
                                </Badge>
                              ))}
                              {product.variants.length > 3 && (
                                <Badge variant="outline" className="text-xs">
                                  +{product.variants.length - 3}
                                </Badge>
                              )}
                            </div>
                          </div>
                        ) : (
                          // Show price and stock for products without variants
                          <>
                            <p className="text-sm font-bold text-primary mt-1">
                              {defaultUnit && formatRupiah(defaultUnit.list_price_per_sell)}
                              <span className="text-xs text-gray-500 font-normal">/{defaultUnit?.sell_unit?.code}</span>
                            </p>
                            <div className="flex items-center justify-between mt-2">
                              <span className={`text-xs ${lowStock ? 'text-red-600' : 'text-gray-500'}`}>
                                {formatNumber(baseStock)} {product.base_stock_unit?.code}
                              </span>
                              {lowStock && (
                                <Badge variant="destructive" className="text-xs">Stok Rendah</Badge>
                              )}
                            </div>
                          </>
                        )}
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="services" className="flex-1 min-h-0 mt-0">
            <ScrollArea className="h-full">
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 pr-4">
                {services.map(service => (
                  <Card 
                    key={service.id} 
                    className="cursor-pointer hover:shadow-md transition-shadow"
                    onClick={() => addServiceToCart(service)}
                  >
                    <CardContent className="p-3">
                      <p className="font-medium text-sm truncate">{service.name}</p>
                      <p className="text-sm font-bold text-primary mt-1">
                        {formatRupiah(service.default_price)}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </div>

      {/* Cart - Desktop Sidebar */}
      <Card className="hidden md:flex w-[380px] lg:w-[420px] flex-col">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" />
            Keranjang ({cart.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col min-h-0 p-0">
          {/* Customer & Notes */}
          <div className="p-4 border-b space-y-2">
            <Popover open={customerPopoverOpen} onOpenChange={setCustomerPopoverOpen}>
              <PopoverTrigger asChild>
                <div className="relative">
                  <Input
                    placeholder="Pilih atau ketik nama pelanggan..."
                    value={customerName || customerSearch}
                    onChange={(e) => {
                      setCustomerSearch(e.target.value)
                      setCustomerId('')
                      setCustomerName('')
                      setCustomerPopoverOpen(true)
                    }}
                    className="w-full"
                  />
                  {customerId && (
                    <button
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      onClick={() => {
                        setCustomerId('')
                        setCustomerName('')
                        setCustomerPhone('')
                        setCustomerAddress('')
                        setCustomerSearch('')
                      }}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </PopoverTrigger>
              <PopoverContent className="p-0 w-[350px]" align="start">
                <Command>
                  <CommandInput
                    placeholder="Cari pelanggan..."
                    value={customerSearch}
                    onValueChange={setCustomerSearch}
                  />
                  <CommandList>
                    <CommandEmpty>
                      <div className="p-2">
                        <p className="text-sm text-gray-500 mb-2">Pelanggan "{customerSearch}" tidak ditemukan</p>
                        <Button
                          size="sm"
                          className="w-full"
                          variant="outline"
                          onClick={() => {
                            // Use the typed name as new customer
                            setCustomerId('new')
                            setCustomerName(customerSearch)
                            setCustomerPopoverOpen(false)
                          }}
                        >
                          <Plus className="w-4 h-4 mr-2" />
                          Gunakan "{customerSearch}"
                        </Button>
                      </div>
                    </CommandEmpty>
                    <CommandGroup heading="Pelanggan Tersimpan">
                      {customers
                        .filter(c => c.name.toLowerCase().includes(customerSearch.toLowerCase()))
                        .slice(0, 10)
                        .map(c => (
                          <CommandItem
                            key={c.id}
                            value={c.name}
                            onSelect={() => {
                              setCustomerId(c.id)
                              setCustomerName(c.name)
                              setCustomerPhone(c.phone || '')
                              setCustomerAddress(c.address || '')
                              setCustomerSearch('')
                              setCustomerPopoverOpen(false)
                            }}
                          >
                            <Check className={cn(
                              "mr-2 h-4 w-4",
                              customerId === c.id ? "opacity-100" : "opacity-0"
                            )} />
                            <div>
                              <p className="font-medium">{c.name}</p>
                              {c.phone && <p className="text-xs text-gray-500">{c.phone}</p>}
                              {c.address && <p className="text-xs text-gray-400 truncate max-w-[200px]">{c.address}</p>}
                            </div>
                          </CommandItem>
                        ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            {(customerId || customerName) && (
              <>
                <Input
                  type="tel"
                  placeholder="No. HP / Telepon"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full"
                />
                <Textarea
                  placeholder="Alamat pengantaran (opsional)"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  className="w-full min-h-[60px] resize-none"
                  rows={2}
                />
              </>
            )}
            <Input
              placeholder="Catatan (opsional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {/* Cart Items */}
          <ScrollArea className="flex-1 min-h-0">
            <div className="p-4 space-y-3">
              {cart.length === 0 ? (
                <p className="text-center text-gray-500 py-8">
                  Keranjang kosong. Klik produk untuk menambahkan.
                </p>
              ) : (
                cart.map((item, index) => {
                  const { subtotal: itemSubtotal, discountAmount: itemDiscount, finalSubtotal: itemFinal } = calculateItemSubtotal(item)
                  
                  // Build display name with variant
                  const displayName = item.variant_name 
                    ? `${item.product_name} - ${item.variant_name}`
                    : item.product_name || item.service_name
                  
                  return (
                    <div key={item.id} className="border rounded-lg p-3 space-y-2">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate">
                            {displayName}
                          </p>
                          <div className="flex items-center gap-2 flex-wrap">
                            {item.unit_name && (
                              <p className="text-xs text-gray-500">{item.unit_name}</p>
                            )}
                            {item.variant_sku && (
                              <Badge variant="outline" className="text-xs">
                                SKU: {item.variant_sku}
                              </Badge>
                            )}
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0"
                          onClick={() => removeItem(index)}
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>
                      
                      {/* Quantity */}
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 w-7 p-0"
                          onClick={() => updateQuantity(index, item.qty_input - 0.5)}
                        >
                          <Minus className="w-3 h-3" />
                        </Button>
                        <Input
                          type="number"
                          value={item.qty_input}
                          onChange={(e) => updateQuantity(index, Number(e.target.value))}
                          className="h-7 w-16 text-center"
                          min="0.01"
                          step="0.01"
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 w-7 p-0"
                          onClick={() => updateQuantity(index, item.qty_input + 0.5)}
                        >
                          <Plus className="w-3 h-3" />
                        </Button>
                      </div>

                      {/* Price */}
                      <div className="flex items-center gap-2">
                        <Label className="text-xs text-gray-500">Harga:</Label>
                        <Input
                          type="number"
                          value={item.unit_price_final ?? item.recommended_price ?? ''}
                          onChange={(e) => updatePrice(index, Number(e.target.value))}
                          className="h-7 flex-1"
                          min="0"
                        />
                        {item.price_mode === 'manual' && (
                          <Badge variant="secondary" className="text-xs">Manual</Badge>
                        )}
                        {item.override_reason && (
                          <Badge variant="destructive" className="text-xs">OVR</Badge>
                        )}
                      </div>

                      {/* Discount Section */}
                      <div className="bg-gray-50 rounded-lg p-2 space-y-2">
                        <Label className="text-xs font-medium text-gray-700">Diskon:</Label>
                        <div className="flex items-center gap-2">
                          <Select 
                            value={item.discount_type} 
                            onValueChange={(v: DiscountType) => updateDiscount(index, v, item.discount_value)}
                          >
                            <SelectTrigger className="h-7 w-28">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">
                                <div className="flex items-center gap-1">
                                  <X className="w-3 h-3" />
                                  Tanpa
                                </div>
                              </SelectItem>
                              <SelectItem value="percent">
                                <div className="flex items-center gap-1">
                                  <Percent className="w-3 h-3" />
                                  Persen
                                </div>
                              </SelectItem>
                              <SelectItem value="fixed">
                                <div className="flex items-center gap-1">
                                  <DollarSign className="w-3 h-3" />
                                  Rupiah
                                </div>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                          
                          {item.discount_type !== 'none' && (
                            <div className="flex items-center gap-1 flex-1">
                              <Input
                                type="number"
                                value={item.discount_value || ''}
                                onChange={(e) => updateDiscount(index, item.discount_type, Number(e.target.value))}
                                className="h-7 w-20"
                                min="0"
                                max={item.discount_type === 'percent' ? 100 : undefined}
                                placeholder={item.discount_type === 'percent' ? '%' : 'Rp'}
                              />
                              {item.discount_type === 'percent' && (
                                <span className="text-xs text-gray-500">%</span>
                              )}
                            </div>
                          )}
                        </div>
                        
                        {item.discount_type !== 'none' && itemDiscount > 0 && (
                          <div className="flex justify-between text-xs">
                            <span className="text-red-600">
                              - {item.discount_type === 'percent' ? `${item.discount_value}%` : formatRupiah(item.discount_value)}
                            </span>
                            <span className="text-red-600 font-medium">
                              - {formatRupiah(itemDiscount)}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Subtotal */}
                      <div className="flex justify-between items-end pt-1">
                        <div className="text-xs text-gray-500">
                          {formatNumber(item.qty_input)} × {formatRupiah(item.unit_price_final ?? item.recommended_price ?? 0)}
                        </div>
                        <div className="text-right">
                          {itemDiscount > 0 && (
                            <p className="text-xs text-gray-400 line-through">
                              {formatRupiah(itemSubtotal)}
                            </p>
                          )}
                          <p className="text-sm font-bold text-primary">
                            {formatRupiah(itemFinal)}
                          </p>
                        </div>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </ScrollArea>

          {/* Totals */}
          <div className="p-4 border-t space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Subtotal</span>
              <span>{formatRupiah(subtotal)}</span>
            </div>
            {totalDiscount > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-red-600">Diskon</span>
                <span className="text-red-600">- {formatRupiah(totalDiscount)}</span>
              </div>
            )}
            <Separator />
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold">Total</span>
              <span className="text-xl font-bold text-primary">{formatRupiah(grandTotal)}</span>
            </div>
            <Button 
              className="w-full" 
              size="lg"
              onClick={openPaymentDialog}
              disabled={cart.length === 0}
            >
              <CreditCard className="w-5 h-5 mr-2" />
              Bayar
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Mobile Floating Cart Button */}
      <div className="fixed bottom-16 left-3 right-3 md:hidden z-30">
        <Sheet>
          <SheetTrigger asChild>
            <Button 
              className="w-full h-14 shadow-lg rounded-xl text-base"
              size="lg"
            >
              <ShoppingCart className="w-5 h-5 mr-2" />
              Keranjang ({cart.length})
              {cart.length > 0 && (
                <span className="ml-2 font-bold">
                  • {formatRupiah(grandTotal)}
                </span>
              )}
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="h-[85vh] sm:h-[90vh] rounded-t-2xl p-0 flex flex-col max-h-[85vh] sm:max-h-[90vh]">
            <SheetHeader className="p-4 border-b">
              <SheetTitle className="flex items-center gap-2 text-left">
                <ShoppingCart className="w-5 h-5" />
                Keranjang ({cart.length})
              </SheetTitle>
            </SheetHeader>
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
              <ScrollArea className="flex-1">
                <div className="p-4 space-y-3">
                  {cart.length === 0 ? (
                    <p className="text-center text-gray-500 py-8">
                      Keranjang kosong. Klik produk untuk menambahkan.
                    </p>
                  ) : (
                    cart.map((item, index) => {
                      const { subtotal: itemSubtotal, discountAmount: itemDiscount, finalSubtotal: itemFinal } = calculateItemSubtotal(item)
                      const displayName = item.variant_name 
                        ? `${item.product_name} - ${item.variant_name}`
                        : item.product_name || item.service_name

                      return (
                        <div key={item.id} className="border rounded-lg p-3 space-y-2">
                          <div className="flex items-start justify-between">
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm truncate">{displayName}</p>
                              <div className="flex items-center gap-2 flex-wrap">
                                {item.unit_name && <p className="text-xs text-gray-500">{item.unit_name}</p>}
                                {item.variant_sku && (
                                  <Badge variant="outline" className="text-xs">SKU: {item.variant_sku}</Badge>
                                )}
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0"
                              onClick={() => removeItem(index)}
                            >
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </div>

                          <div className="flex items-center gap-2">
                            <Button variant="outline" size="sm" className="h-8 w-8 p-0" onClick={() => updateQuantity(index, item.qty_input - 0.5)}>
                              <Minus className="w-3 h-3" />
                            </Button>
                            <Input
                              type="number"
                              value={item.qty_input}
                              onChange={(e) => updateQuantity(index, Number(e.target.value))}
                              className="h-8 w-16 text-center"
                              min="0.01"
                              step="0.01"
                            />
                            <Button variant="outline" size="sm" className="h-8 w-8 p-0" onClick={() => updateQuantity(index, item.qty_input + 0.5)}>
                              <Plus className="w-3 h-3" />
                            </Button>
                          </div>

                          <div className="flex items-center gap-2">
                            <Label className="text-xs text-gray-500">Harga:</Label>
                            <Input
                              type="number"
                              value={item.unit_price_final ?? item.recommended_price ?? ''}
                              onChange={(e) => updatePrice(index, Number(e.target.value))}
                              className="h-8 flex-1"
                              min="0"
                            />
                            {item.price_mode === 'manual' && <Badge variant="secondary" className="text-xs">Manual</Badge>}
                          </div>

                          <div className="flex justify-between items-end pt-1">
                            <div className="text-xs text-gray-500">
                              {formatNumber(item.qty_input)} × {formatRupiah(item.unit_price_final ?? item.recommended_price ?? 0)}
                            </div>
                            <p className="text-sm font-bold text-primary">{formatRupiah(itemFinal)}</p>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </ScrollArea>
              
              <div className="p-4 border-t space-y-2 bg-white">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Subtotal</span>
                  <span>{formatRupiah(subtotal)}</span>
                </div>
                {totalDiscount > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-red-600">Diskon</span>
                    <span className="text-red-600">- {formatRupiah(totalDiscount)}</span>
                  </div>
                )}
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold">Total</span>
                  <span className="text-xl font-bold text-primary">{formatRupiah(grandTotal)}</span>
                </div>
                <SheetTrigger asChild>
                  <Button 
                    className="w-full" 
                    size="lg"
                    onClick={openPaymentDialog}
                    disabled={cart.length === 0}
                  >
                    <CreditCard className="w-5 h-5 mr-2" />
                    Bayar
                  </Button>
                </SheetTrigger>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* Variant Selection Dialog */}
      <Dialog open={variantDialogOpen} onOpenChange={setVariantDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] flex flex-col p-0">
          <DialogHeader className="p-4 sm:p-6 pb-0 flex-shrink-0">
            <DialogTitle>Pilih Varian</DialogTitle>
            <DialogDescription>
              {selectedProductForVariant?.name} memiliki beberapa varian. Pilih varian yang ingin ditambahkan ke keranjang.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 p-4 sm:p-6 overflow-y-auto flex-1 min-h-0">
            {selectedProductForVariant?.variants.map(variant => {
              const stock = getStockForVariant(selectedProductForVariant, variant.id)
              const unit = getDefaultUnitForVariant(selectedProductForVariant, variant.id)
              const lowStock = stock < 10
              
              return (
                <Card 
                  key={variant.id}
                  className={`cursor-pointer hover:shadow-md transition-shadow ${lowStock ? 'border-red-200' : ''}`}
                  onClick={() => addVariantToCart(selectedProductForVariant, variant)}
                >
                  <CardContent className="p-3">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <p className="font-medium text-sm">{variant.variant_name}</p>
                        {variant.sku && (
                          <p className="text-xs text-gray-500">SKU: {variant.sku}</p>
                        )}
                        {variant.barcode && (
                          <p className="text-xs text-gray-400">Barcode: {variant.barcode}</p>
                        )}
                      </div>
                      {lowStock && (
                        <Badge variant="destructive" className="text-xs">Stok Rendah</Badge>
                      )}
                    </div>
                    
                    <div className="flex items-center justify-between mt-2">
                      <p className="text-sm font-bold text-primary">
                        {unit && formatRupiah(unit.list_price_per_sell)}
                        <span className="text-xs text-gray-500 font-normal">/{unit?.sell_unit?.code}</span>
                      </p>
                      <span className={`text-xs ${lowStock ? 'text-red-600' : 'text-gray-500'}`}>
                        Stok: {formatNumber(stock)} {selectedProductForVariant.base_stock_unit?.code}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
          <div className="p-4 sm:p-6 pt-2 border-t bg-white flex-shrink-0">
            <Button 
              variant="outline" 
              onClick={() => {
                setVariantDialogOpen(false)
                setSelectedProductForVariant(null)
              }}
              className="w-full"
            >
              Batal
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Payment Dialog */}
      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] flex flex-col p-0">
          <DialogHeader className="p-4 sm:p-6 pb-0 flex-shrink-0">
            <DialogTitle>Pembayaran</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 sm:space-y-4 p-4 sm:p-6 overflow-y-auto flex-1 min-h-0">
            <div className="p-4 bg-gray-50 rounded-lg">
              <div className="flex justify-between text-sm mb-1">
                <span>Subtotal</span>
                <span>{formatRupiah(subtotal)}</span>
              </div>
              {totalDiscount > 0 && (
                <div className="flex justify-between text-sm mb-1 text-red-600">
                  <span>Diskon</span>
                  <span>- {formatRupiah(totalDiscount)}</span>
                </div>
              )}
              <Separator className="my-2" />
              <div className="flex justify-between">
                <span className="text-lg font-bold">Total</span>
                <span className="text-2xl font-bold text-primary">{formatRupiah(grandTotal)}</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Metode Pembayaran</Label>
              <div className="flex gap-2">
                <Button
                  variant={paymentMethod === 'cash' ? 'default' : 'outline'}
                  className="flex-1"
                  onClick={() => setPaymentMethod('cash')}
                >
                  <Banknote className="w-4 h-4 mr-2" />
                  Tunai
                </Button>
                <Button
                  variant={paymentMethod === 'transfer' ? 'default' : 'outline'}
                  className="flex-1"
                  onClick={() => setPaymentMethod('transfer')}
                >
                  <CreditCard className="w-4 h-4 mr-2" />
                  Transfer
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Status Pembayaran</Label>
              <div className="flex gap-2">
                <Button
                  variant={paymentState === 'paid' ? 'default' : 'outline'}
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setPaymentState('paid')
                    setPaidAmount(grandTotal)
                  }}
                >
                  <Check className="w-4 h-4 mr-1" />
                  Lunas
                </Button>
                <Button
                  variant={paymentState === 'partial' ? 'default' : 'outline'}
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setPaymentState('partial')
                    setPaidAmount(0)
                    setCashReceived(null)
                  }}
                >
                  Sebagian
                </Button>
                <Button
                  variant={paymentState === 'credit' ? 'default' : 'outline'}
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setPaymentState('credit')
                    setPaidAmount(0)
                    setCashReceived(null)
                  }}
                >
                  <Clock className="w-4 h-4 mr-1" />
                  Tempo
                </Button>
              </div>
            </div>

            {paymentMethod === 'cash' && paymentState === 'partial' && (
              <div className="space-y-2 p-3 bg-yellow-50 rounded-lg">
                <Label>Jumlah Bayar Sekarang</Label>
                <Input
                  type="number"
                  value={paidAmount || ''}
                  onChange={(e) => setPaidAmount(Number(e.target.value))}
                  placeholder={`Maks: ${formatRupiah(grandTotal - 1)}`}
                  max={grandTotal - 1}
                  min={1}
                />
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Sisa piutang:</span>
                  <span className="font-medium text-yellow-700">
                    {formatRupiah(grandTotal - (paidAmount || 0))}
                  </span>
                </div>
                {paidAmount > 0 && paidAmount < grandTotal && (
                  <p className="text-xs text-green-600">
                    ✓ Customer bayar {formatRupiah(paidAmount)}, sisanya dicatat sebagai piutang
                  </p>
                )}
              </div>
            )}

            {paymentMethod === 'cash' && paymentState === 'credit' && (
              <div className="space-y-2 p-3 bg-red-50 rounded-lg">
                <p className="text-sm text-red-700">
                  <strong>Tempo:</strong> Seluruh tagihan {formatRupiah(grandTotal)} dicatat sebagai piutang.
                </p>
              </div>
            )}

            {paymentMethod === 'cash' && (paymentState === 'paid' || paymentState === 'partial') && (
              <div className="space-y-2">
                <Label>Uang Diterima dari Customer</Label>
                <Input
                  type="number"
                  value={cashReceived ?? ''}
                  onChange={(e) => setCashReceived(e.target.value ? Number(e.target.value) : null)}
                  placeholder={`Minimal: ${formatRupiah(paymentState === 'partial' ? (paidAmount || 0) : grandTotal)}`}
                />
                {cashReceived !== null && cashReceived >= (paymentState === 'partial' ? (paidAmount || 0) : grandTotal) && (
                  <p className="text-sm text-green-600">
                    Kembalian: {formatRupiah(cashReceived - (paymentState === 'partial' ? (paidAmount || 0) : grandTotal))}
                  </p>
                )}
              </div>
            )}

            {paymentMethod === 'transfer' && paymentState === 'paid' && (
              <div className="space-y-2 p-3 bg-blue-50 rounded-lg">
                <p className="text-sm text-blue-800">
                  <strong>Jumlah Transfer:</strong> {formatRupiah(grandTotal)}
                </p>
                <p className="text-xs text-blue-600">
                  Pastikan customer sudah mentransfer jumlah di atas sebelum memproses.
                </p>
              </div>
            )}

            {paymentMethod === 'transfer' && paymentState === 'partial' && (
              <div className="space-y-3 p-3 bg-blue-50 rounded-lg">
                <div className="space-y-2">
                  <Label>Jumlah yang Ditransfer Customer</Label>
                  <Input
                    type="number"
                    value={paidAmount || ''}
                    onChange={(e) => setPaidAmount(Number(e.target.value))}
                    placeholder={`Maks: ${formatRupiah(grandTotal - 1)}`}
                    max={grandTotal - 1}
                    min={1}
                  />
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Sisa piutang:</span>
                    <span className="font-medium text-yellow-700">
                      {formatRupiah(grandTotal - (paidAmount || 0))}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {paymentMethod === 'transfer' && paymentState === 'credit' && (
              <div className="space-y-2 p-3 bg-red-50 rounded-lg">
                <p className="text-sm text-red-700">
                  <strong>Tempo:</strong> Seluruh tagihan {formatRupiah(grandTotal)} dicatat sebagai piutang.
                </p>
                <p className="text-xs text-red-600">
                  Tidak ada pembayaran transfer saat ini.
                </p>
              </div>
            )}

            {paymentMethod === 'transfer' && (paymentState === 'paid' || paymentState === 'partial') && (
              <div className="space-y-3 p-3 bg-blue-50 rounded-lg">
                <div className="space-y-2">
                  <Label>Referensi Transfer (opsional)</Label>
                  <Input
                    type="text"
                    value={transferReference}
                    onChange={(e) => setTransferReference(e.target.value)}
                    placeholder="Contoh: TRF-20240115-001 atau nama pengirim"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Bukti Transfer (Gambar)</Label>
                  <div className="flex items-center gap-3">
                    <label className="cursor-pointer">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleUploadProof}
                        className="hidden"
                        disabled={uploadingProof}
                      />
                      <div className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors inline-flex items-center gap-2">
                        {uploadingProof ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Uploading...
                          </>
                        ) : (
                          <>
                            <Upload className="w-4 h-4" />
                            Upload Gambar
                          </>
                        )}
                      </div>
                    </label>
                    {transferProofUrl && (
                      <span className="text-sm text-green-600 flex items-center gap-1">
                        <Check className="w-4 h-4" />
                        Gambar berhasil diupload
                      </span>
                    )}
                  </div>

                  {transferProofUrl && (
                    <div className="mt-2">
                      <img
                        src={transferProofUrl}
                        alt="Bukti Transfer"
                        className="max-w-full h-32 object-cover rounded border"
                      />
                    </div>
                  )}

                  <p className="text-xs text-blue-600">
                    Upload screenshot atau foto bukti transfer (JPG, PNG, max 5MB)
                  </p>
                </div>
              </div>
            )}

            {paymentState !== 'paid' && (
              <div className="space-y-2">
                <Label>Jatuh Tempo (opsional)</Label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            )}
          </div>
          <div className="p-4 sm:p-6 pt-2 border-t bg-white flex-shrink-0">
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
              <Button 
                variant="outline" 
                onClick={() => setPaymentDialogOpen(false)}
                className="flex-1 sm:flex-none order-2 sm:order-1"
              >
                Batal
              </Button>
              <Button 
                onClick={handlePayment} 
                disabled={submitting}
                className="flex-1 order-1 sm:order-2"
              >
                {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Proses Pembayaran
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* PIN Dialog */}
      <Dialog open={pinDialogOpen} onOpenChange={setPinDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] flex flex-col p-0">
          <DialogHeader className="p-4 sm:p-6 pb-0 flex-shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-yellow-500" />
              Override Harga - Perlu PIN Admin
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 p-4 sm:p-6 overflow-y-auto flex-1 min-h-0">
            <div className="p-3 bg-yellow-50 rounded-lg">
              <p className="text-sm text-yellow-800">
                Harga di bawah batas minimum. Masukkan PIN admin untuk menyetujui override.
              </p>
            </div>
            <div className="space-y-2">
              <Label>PIN Admin</Label>
              <Input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Masukkan PIN"
              />
            </div>
            <div className="space-y-2">
              <Label>Alasan Override</Label>
              <Input
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="Contoh: Harga spesial pelanggan tetap"
              />
            </div>
            {pinError && <p className="text-sm text-red-500">{pinError}</p>}
          </div>
          <div className="p-4 sm:p-6 pt-2 border-t bg-white flex-shrink-0">
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
              <Button variant="outline" onClick={() => setPinDialogOpen(false)} className="flex-1 sm:flex-none">Batal</Button>
              <Button onClick={handlePinSubmit} className="flex-1">Verifikasi PIN</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Result Dialog */}
      <Dialog open={resultDialogOpen} onOpenChange={setResultDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] flex flex-col p-0">
          <DialogHeader className="p-4 sm:p-6 pb-0 flex-shrink-0">
            <DialogTitle className="text-green-600 flex items-center gap-2">
              <Check className="w-5 h-5" />
              Transaksi Berhasil
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 p-4 sm:p-6 overflow-y-auto flex-1 min-h-0">
            <div className="text-center">
              <p className="text-sm text-gray-600">No. Invoice</p>
              <p className="text-2xl font-bold">{transactionResult?.invoice_no}</p>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg text-center">
              <p className="text-sm text-gray-600">Total</p>
              <p className="text-3xl font-bold text-primary">
                {formatRupiah(transactionResult?.grand_total || 0)}
              </p>
            </div>
            {transactionResult?.remaining_amount && transactionResult.remaining_amount > 0 && (
              <div className="p-3 bg-yellow-50 rounded-lg">
                <p className="text-sm text-yellow-800">
                  Sisa piutang: {formatRupiah(transactionResult.remaining_amount)}
                </p>
              </div>
            )}
            {transactionResult?.change_amount && transactionResult.change_amount > 0 && (
              <div className="p-3 bg-green-50 rounded-lg">
                <p className="text-sm text-green-800">
                  Kembalian: {formatRupiah(transactionResult.change_amount)}
                </p>
              </div>
            )}
          </div>
          <div className="p-4 sm:p-6 pt-2 border-t bg-white flex-shrink-0">
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
              <Button 
                variant="outline" 
                onClick={() => setResultDialogOpen(false)}
                className="flex-1 sm:flex-none"
              >
                Transaksi Baru
              </Button>
              <Button 
                onClick={() => {
                  if (transactionResult?.transaction_id) {
                    window.open(`/dashboard/cashier/receipt/${transactionResult.transaction_id}`, '_blank')
                  }
                }}
                className="flex-1"
              >
                Cetak Struk
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
