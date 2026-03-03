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
import { Plus, Loader2, Package, TrendingUp, TrendingDown, ArrowUpDown, Layers } from 'lucide-react'
import { formatRupiah, formatNumber, formatDateTime } from '@/lib/utils'
import type { Product, StockMovement, Unit, ProductVariant } from '@/lib/supabase/types'

interface InventoryItem {
  product_id: string
  variant_id: string | null
  stock_base: number
}

interface StockItem extends Product {
  inventory: InventoryItem[]
  variants: ProductVariant[]
  base_stock_unit: Unit
}

interface StockMovementWithVariant extends StockMovement {
  product: Product
  variant: ProductVariant | null
}

export default function StockPage() {
  const [products, setProducts] = useState<StockItem[]>([])
  const [movements, setMovements] = useState<StockMovementWithVariant[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [movementType, setMovementType] = useState<'in' | 'adjust'>('in')
  const [selectedProductId, setSelectedProductId] = useState<string>('')
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null)
  const [quantity, setQuantity] = useState<number>(0)
  const [note, setNote] = useState('')
  const supabase = createClient()

  const fetchData = async () => {
    setLoading(true)
    
    // Fetch products with variants and inventory
    const { data: productsData } = await supabase
      .from('products')
      .select(`
        *,
        inventory:inventories(product_id, variant_id, stock_base),
        variants:product_variants!product_variants_product_id_fkey(*),
        base_stock_unit:units!products_base_stock_unit_id_fkey(*)
      `)
      .eq('is_active', true)
      .order('name')
    setProducts(productsData || [])

    // Fetch stock movements with variant info
    const { data: movementsData } = await supabase
      .from('stock_movements')
      .select(`
        *,
        product:products(*),
        variant:product_variants(*)
      `)
      .order('created_at', { ascending: false })
      .limit(50)
    setMovements(movementsData || [])

    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [])

  // Get stock for a product (and optionally variant)
  const getStock = (product: StockItem, variantId: string | null = null): number => {
    const inv = product.inventory?.find(i => i.variant_id === variantId || (!i.variant_id && !variantId))
    return inv?.stock_base || 0
  }

  // Get selected product
  const selectedProduct = products.find(p => p.id === selectedProductId)
  
  // Get current stock for selection
  const currentStock = selectedProduct ? getStock(selectedProduct, selectedVariantId) : 0

  const openDialog = () => {
    setSelectedProductId('')
    setSelectedVariantId(null)
    setQuantity(0)
    setNote('')
    setMovementType('in')
    setDialogOpen(true)
  }

  const handleProductChange = (productId: string) => {
    setSelectedProductId(productId)
    const product = products.find(p => p.id === productId)
    if (product?.variants && product.variants.length > 0) {
      // Auto select first variant
      setSelectedVariantId(product.variants[0].id)
    } else {
      setSelectedVariantId(null)
    }
  }

  const handleSubmit = async () => {
    if (!selectedProductId || quantity <= 0) {
      alert('Pilih produk dan masukkan jumlah')
      return
    }

    const product = products.find(p => p.id === selectedProductId)
    if (product?.variants && product.variants.length > 0 && !selectedVariantId) {
      alert('Pilih varian produk')
      return
    }

    setSaving(true)
    try {
      // Insert stock movement
      await supabase
        .from('stock_movements')
        .insert({
          product_id: selectedProductId,
          variant_id: selectedVariantId,
          type: movementType,
          qty_base: quantity,
          note: note || null
        })

      // Update inventory
      if (movementType === 'in') {
        // For stock in, add to existing
        const { data: existingInv } = await supabase
          .from('inventories')
          .select('stock_base')
          .eq('product_id', selectedProductId)
          .is('variant_id', selectedVariantId)
          .single()
        
        const currentStock = existingInv?.stock_base || 0
        
        await supabase
          .from('inventories')
          .upsert({
            product_id: selectedProductId,
            variant_id: selectedVariantId,
            stock_base: currentStock + quantity
          }, {
            onConflict: 'product_id,variant_id'
          })
      } else {
        // Adjust - set to absolute value
        await supabase
          .from('inventories')
          .upsert({
            product_id: selectedProductId,
            variant_id: selectedVariantId,
            stock_base: quantity
          }, {
            onConflict: 'product_id,variant_id'
          })
      }

      setDialogOpen(false)
      fetchData()
    } catch (error) {
      console.error('Error:', error)
      alert('Terjadi kesalahan')
    } finally {
      setSaving(false)
    }
  }

  // Calculate low stock items (considering variants)
  const lowStockItems: { product: StockItem; variant: ProductVariant | null; stock: number }[] = []
  products.forEach(product => {
    if (product.variants && product.variants.length > 0) {
      product.variants.forEach(variant => {
        const stock = getStock(product, variant.id)
        if (stock < 10) {
          lowStockItems.push({ product, variant, stock })
        }
      })
    } else {
      const stock = getStock(product, null)
      if (stock < 10) {
        lowStockItems.push({ product, variant: null, stock })
      }
    }
  })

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
          <h1 className="text-2xl font-bold text-gray-900">Manajemen Stok</h1>
          <p className="text-gray-600">Kelola stok masuk dan penyesuaian</p>
        </div>
        <Button onClick={openDialog}>
          <Plus className="w-4 h-4 mr-2" />
          Input Stok
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Produk</p>
                <p className="text-2xl font-bold">{products.length}</p>
              </div>
              <Package className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Stok Menipis</p>
                <p className="text-2xl font-bold text-red-600">{lowStockItems.length}</p>
              </div>
              <TrendingDown className="w-8 h-8 text-red-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Pergerakan Hari Ini</p>
                <p className="text-2xl font-bold">
                  {movements.filter(m => new Date(m.created_at).toDateString() === new Date().toDateString()).length}
                </p>
              </div>
              <ArrowUpDown className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Low Stock Alert */}
      {lowStockItems.length > 0 && (
        <Card className="border-red-200 bg-red-50">
          <CardHeader>
            <CardTitle className="text-lg text-red-700">Peringatan Stok Menipis</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {lowStockItems.map(({ product, variant, stock }) => (
                <Badge key={`${product.id}-${variant?.id || 'base'}`} variant="destructive">
                  {product.name}{variant ? ` - ${variant.variant_name}` : ''}: {formatNumber(stock)} {product.base_stock_unit?.code}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stock Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Daftar Stok</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Produk</TableHead>
                <TableHead>Varian</TableHead>
                <TableHead>Satuan</TableHead>
                <TableHead className="text-right">Stok</TableHead>
                <TableHead className="text-right">Nilai Stok</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((product) => {
                const hasVariants = product.variants && product.variants.length > 0
                
                if (hasVariants) {
                  // Show each variant as a row
                  return product.variants.map((variant, idx) => {
                    const stock = getStock(product, variant.id)
                    return (
                      <TableRow key={`${product.id}-${variant.id}`}>
                        <TableCell className="font-medium">
                          {idx === 0 ? product.name : ''}
                          {idx === 0 && (
                            <Badge variant="secondary" className="ml-2">
                              <Layers className="w-3 h-3 mr-1" />
                              {product.variants.length} varian
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{variant.variant_name}</Badge>
                          {variant.sku && <span className="text-xs text-gray-500 ml-1">({variant.sku})</span>}
                        </TableCell>
                        <TableCell>{product.base_stock_unit?.code}</TableCell>
                        <TableCell className="text-right">
                          <span className={stock < 10 ? 'text-red-600 font-medium' : ''}>
                            {formatNumber(stock)}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          {formatRupiah(stock * product.cost_per_base)}
                        </TableCell>
                      </TableRow>
                    )
                  })
                } else {
                  // Show product without variants
                  const stock = getStock(product, null)
                  return (
                    <TableRow key={product.id}>
                      <TableCell className="font-medium">{product.name}</TableCell>
                      <TableCell>-</TableCell>
                      <TableCell>{product.base_stock_unit?.code}</TableCell>
                      <TableCell className="text-right">
                        <span className={stock < 10 ? 'text-red-600 font-medium' : ''}>
                          {formatNumber(stock)}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        {formatRupiah(stock * product.cost_per_base)}
                      </TableCell>
                    </TableRow>
                  )
                }
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Recent Movements */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Riwayat Pergerakan Stok</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Waktu</TableHead>
                <TableHead>Produk</TableHead>
                <TableHead>Tipe</TableHead>
                <TableHead className="text-right">Jumlah</TableHead>
                <TableHead>Catatan</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {movements.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-gray-500 py-8">
                    Belum ada pergerakan stok
                  </TableCell>
                </TableRow>
              ) : (
                movements.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="text-sm">{formatDateTime(m.created_at)}</TableCell>
                    <TableCell>
                      {m.product?.name}
                      {m.variant && (
                        <Badge variant="outline" className="ml-1">{m.variant.variant_name}</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={m.type === 'in' ? 'default' : m.type === 'out' ? 'destructive' : 'secondary'}>
                        {m.type === 'in' ? 'Masuk' : m.type === 'out' ? 'Keluar' : 'Adjust'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">{formatNumber(m.qty_base)}</TableCell>
                    <TableCell className="text-sm text-gray-500">{m.note || '-'}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Input Stok</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Tipe</Label>
              <Select value={movementType} onValueChange={(v: 'in' | 'adjust') => setMovementType(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="in">Stok Masuk</SelectItem>
                  <SelectItem value="adjust">Penyesuaian (Set Nilai)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Produk</Label>
              <Select value={selectedProductId} onValueChange={handleProductChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih produk" />
                </SelectTrigger>
                <SelectContent>
                  {products.map(p => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                      {p.variants && p.variants.length > 0 && ` (${p.variants.length} varian)`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {/* Variant selector if product has variants */}
            {selectedProduct?.variants && selectedProduct.variants.length > 0 && (
              <div className="space-y-2">
                <Label>Varian</Label>
                <Select 
                  value={selectedVariantId || ''} 
                  onValueChange={(v) => setSelectedVariantId(v || null)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih varian" />
                  </SelectTrigger>
                  <SelectContent>
                    {selectedProduct.variants.map(v => {
                      const stock = getStock(selectedProduct, v.id)
                      return (
                        <SelectItem key={v.id} value={v.id}>
                          {v.variant_name} (Stok: {formatNumber(stock)})
                          {v.sku && ` - ${v.sku}`}
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </div>
            )}
            
            <div className="space-y-2">
              <Label>{movementType === 'in' ? 'Jumlah Masuk' : 'Stok Baru'}</Label>
              <Input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                min="0"
                step="0.01"
              />
              <p className="text-xs text-gray-500">
                Stok saat ini: {formatNumber(currentStock)} {selectedProduct?.base_stock_unit?.code || ''}
              </p>
            </div>
            <div className="space-y-2">
              <Label>Catatan</Label>
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Opsional"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
            <Button onClick={handleSubmit} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
