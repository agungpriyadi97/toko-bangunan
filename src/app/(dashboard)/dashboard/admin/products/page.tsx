'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Pencil, Trash2, Loader2, Search, Package } from 'lucide-react'
import { formatRupiah, formatNumber } from '@/lib/utils'
import type { Product, Category, Unit, ProductUnit, Inventory } from '@/lib/supabase/types'

interface ProductWithDetails extends Product {
  category?: Category
  base_stock_unit: Unit
  product_units: (ProductUnit & { sell_unit: Unit })[]
  inventory?: Inventory
}

interface ProductUnitInput {
  sell_unit_id: string
  conversion_to_base: number
  list_price_per_sell: number
  min_price_per_sell: number | null
  min_margin_percent: number | null
  is_default: boolean
}

export default function ProductsPage() {
  const [products, setProducts] = useState<ProductWithDetails[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterCategory, setFilterCategory] = useState<string>('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<ProductWithDetails | null>(null)
  const [saving, setSaving] = useState(false)
  const supabase = createClient()

  // Form state
  const [formName, setFormName] = useState('')
  const [formSku, setFormSku] = useState('')
  const [formBarcode, setFormBarcode] = useState('')
  const [formCategoryId, setFormCategoryId] = useState<string>('')
  const [formBaseUnitId, setFormBaseUnitId] = useState<string>('')
  const [formCostPerBase, setFormCostPerBase] = useState<number>(0)
  const [formIsActive, setFormIsActive] = useState(true)
  const [formProductUnits, setFormProductUnits] = useState<ProductUnitInput[]>([])

  const fetchData = useCallback(async () => {
    setLoading(true)
    
    // Fetch products with related data
    const { data: productsData } = await supabase
      .from('products')
      .select(`
        *,
        category:categories(*),
        base_stock_unit:units!products_base_stock_unit_id_fkey(*),
        product_units(
          *,
          sell_unit:units(*)
        )
      `)
      .order('name')

    // Fetch inventories
    const { data: inventories } = await supabase
      .from('inventories')
      .select('*')

    // Combine data
    const productsWithInventory = (productsData || []).map(p => ({
      ...p,
      inventory: inventories?.find(i => i.product_id === p.id),
      base_stock_unit: p.base_stock_unit as Unit,
      product_units: (p.product_units || []) as (ProductUnit & { sell_unit: Unit })[]
    }))

    setProducts(productsWithInventory)

    // Fetch categories and units
    const { data: categoriesData } = await supabase
      .from('categories')
      .select('*')
      .order('name')
    setCategories(categoriesData || [])

    const { data: unitsData } = await supabase
      .from('units')
      .select('*')
      .order('name')
    setUnits(unitsData || [])

    setLoading(false)
  }, [supabase])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  }

  const openAddDialog = () => {
    setEditingProduct(null)
    setFormName('')
    setFormSku('')
    setFormBarcode('')
    setFormCategoryId('')
    setFormBaseUnitId('')
    setFormCostPerBase(0)
    setFormIsActive(true)
    setFormProductUnits([])
    setDialogOpen(true)
  }

  const openEditDialog = (product: ProductWithDetails) => {
    setEditingProduct(product)
    setFormName(product.name)
    setFormSku(product.sku || '')
    setFormBarcode(product.barcode || '')
    setFormCategoryId(product.category_id || '')
    setFormBaseUnitId(product.base_stock_unit_id)
    setFormCostPerBase(product.cost_per_base)
    setFormIsActive(product.is_active)
    setFormProductUnits(
      product.product_units.map(pu => ({
        sell_unit_id: pu.sell_unit_id,
        conversion_to_base: pu.conversion_to_base,
        list_price_per_sell: pu.list_price_per_sell,
        min_price_per_sell: pu.min_price_per_sell,
        min_margin_percent: pu.min_margin_percent,
        is_default: pu.is_default
      }))
    )
    setDialogOpen(true)
  }

  const addProductUnit = () => {
    setFormProductUnits([
      ...formProductUnits,
      {
        sell_unit_id: '',
        conversion_to_base: 1,
        list_price_per_sell: 0,
        min_price_per_sell: null,
        min_margin_percent: null,
        is_default: formProductUnits.length === 0
      }
    ])
  }

  const updateProductUnit = (index: number, field: keyof ProductUnitInput, value: string | number | boolean | null) => {
    const updated = [...formProductUnits]
    updated[index] = { ...updated[index], [field]: value }
    
    // Ensure only one default
    if (field === 'is_default' && value === true) {
      updated.forEach((u, i) => {
        if (i !== index) u.is_default = false
      })
    }
    
    setFormProductUnits(updated)
  }

  const removeProductUnit = (index: number) => {
    setFormProductUnits(formProductUnits.filter((_, i) => i !== index))
  }

  const handleSave = async () => {
    if (!formName.trim() || !formBaseUnitId) {
      alert('Nama dan satuan dasar wajib diisi')
      return
    }

    setSaving(true)
    const slug = generateSlug(formName)

    try {
      let productId = editingProduct?.id

      if (editingProduct) {
        // Update product
        await supabase
          .from('products')
          .update({
            name: formName.trim(),
            slug,
            sku: formSku || null,
            barcode: formBarcode || null,
            category_id: formCategoryId || null,
            base_stock_unit_id: formBaseUnitId,
            cost_per_base: formCostPerBase,
            is_active: formIsActive
          })
          .eq('id', editingProduct.id)

        // Delete existing product units
        await supabase
          .from('product_units')
          .delete()
          .eq('product_id', editingProduct.id)
      } else {
        // Create product
        const { data: newProduct } = await supabase
          .from('products')
          .insert({
            name: formName.trim(),
            slug,
            sku: formSku || null,
            barcode: formBarcode || null,
            category_id: formCategoryId || null,
            base_stock_unit_id: formBaseUnitId,
            cost_per_base: formCostPerBase,
            is_active: formIsActive
          })
          .select()
          .single()

        productId = newProduct?.id

        // Create inventory record
        if (productId) {
          await supabase
            .from('inventories')
            .insert({ product_id: productId, stock_base: 0 })
        }
      }

      // Create product units
      if (productId && formProductUnits.length > 0) {
        await supabase
          .from('product_units')
          .insert(
            formProductUnits
              .filter(u => u.sell_unit_id)
              .map(u => ({
                product_id: productId,
                sell_unit_id: u.sell_unit_id,
                conversion_to_base: u.conversion_to_base,
                list_price_per_sell: u.list_price_per_sell,
                min_price_per_sell: u.min_price_per_sell,
                min_margin_percent: u.min_margin_percent,
                is_default: u.is_default
              }))
          )
      }

      setDialogOpen(false)
      fetchData()
    } catch (error) {
      console.error('Error saving product:', error)
      alert('Terjadi kesalahan saat menyimpan produk')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Hapus produk ini? Stok dan riwayat akan ikut terhapus.')) return

    await supabase.from('products').delete().eq('id', id)
    fetchData()
  }

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.sku?.toLowerCase().includes(search.toLowerCase()) ?? false) ||
      (p.barcode?.toLowerCase().includes(search.toLowerCase()) ?? false)
    const matchesCategory = filterCategory === 'all' || p.category_id === filterCategory
    return matchesSearch && matchesCategory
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
          <h1 className="text-2xl font-bold text-gray-900">Produk</h1>
          <p className="text-gray-600">Kelola produk dan satuan jual</p>
        </div>
        <Button onClick={openAddDialog}>
          <Plus className="w-4 h-4 mr-2" />
          Tambah Produk
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Cari nama, SKU, atau barcode..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Semua Kategori" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kategori</SelectItem>
                {categories.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Produk</TableHead>
                <TableHead>Kategori</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Satuan Jual</TableHead>
                <TableHead className="text-right">Stok</TableHead>
                <TableHead className="text-right">Harga</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProducts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-gray-500 py-8">
                    <Package className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                    Tidak ada produk ditemukan
                  </TableCell>
                </TableRow>
              ) : (
                filteredProducts.map((product) => {
                  const defaultUnit = product.product_units.find(u => u.is_default) || product.product_units[0]
                  const stockDisplay = product.inventory
                    ? `${formatNumber(product.inventory.stock_base)} ${product.base_stock_unit.code}`
                    : '0'
                  
                  return (
                    <TableRow key={product.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{product.name}</p>
                          {product.barcode && (
                            <p className="text-xs text-gray-500">{product.barcode}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {product.category?.name || 'Tanpa Kategori'}
                        </Badge>
                      </TableCell>
                      <TableCell>{product.sku || '-'}</TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {product.product_units.map((pu, i) => (
                            <div key={pu.id}>
                              {pu.sell_unit.code}
                              {pu.conversion_to_base !== 1 && (
                                <span className="text-gray-500">
                                  {' '}({pu.conversion_to_base} {product.base_stock_unit.code})
                                </span>
                              )}
                              {pu.is_default && <span className="text-primary"> *</span>}
                              {i < product.product_units.length - 1 && ', '}
                            </div>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className={product.inventory && product.inventory.stock_base < 10 ? 'text-red-600 font-medium' : ''}>
                          {stockDisplay}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        {defaultUnit && formatRupiah(defaultUnit.list_price_per_sell)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={product.is_active ? 'default' : 'secondary'}>
                          {product.is_active ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditDialog(product)}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(product.id)}
                          >
                            <Trash2 className="w-4 h-4 text-red-500" />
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingProduct ? 'Edit Produk' : 'Tambah Produk'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6 py-4">
            {/* Basic Info */}
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-2">
                <Label>Nama Produk *</Label>
                <Input
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: Semen Tiga Roda 50kg"
                />
              </div>
              <div className="space-y-2">
                <Label>SKU</Label>
                <Input
                  value={formSku}
                  onChange={(e) => setFormSku(e.target.value)}
                  placeholder="SM001"
                />
              </div>
              <div className="space-y-2">
                <Label>Barcode</Label>
                <Input
                  value={formBarcode}
                  onChange={(e) => setFormBarcode(e.target.value)}
                  placeholder="8991001001001"
                />
              </div>
              <div className="space-y-2">
                <Label>Kategori</Label>
                <Select value={formCategoryId} onValueChange={setFormCategoryId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih kategori" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Satuan Dasar (Stok) *</Label>
                <Select value={formBaseUnitId} onValueChange={setFormBaseUnitId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih satuan" />
                  </SelectTrigger>
                  <SelectContent>
                    {units.map(u => (
                      <SelectItem key={u.id} value={u.id}>{u.name} ({u.code})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Harga Modal per Satuan Dasar</Label>
                <Input
                  type="number"
                  value={formCostPerBase}
                  onChange={(e) => setFormCostPerBase(Number(e.target.value))}
                  placeholder="0"
                />
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="rounded"
                />
                <Label htmlFor="is_active">Produk Aktif</Label>
              </div>
            </div>

            {/* Product Units */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Satuan Jual</Label>
                <Button type="button" variant="outline" size="sm" onClick={addProductUnit}>
                  <Plus className="w-4 h-4 mr-1" />
                  Tambah Satuan
                </Button>
              </div>

              {formProductUnits.map((unit, index) => (
                <div key={index} className="p-4 border rounded-lg space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Satuan #{index + 1}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeProductUnit(index)}
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Satuan Jual</Label>
                      <Select
                        value={unit.sell_unit_id}
                        onValueChange={(v) => updateProductUnit(index, 'sell_unit_id', v)}
                      >
                        <SelectTrigger className="h-8">
                          <SelectValue placeholder="Pilih" />
                        </SelectTrigger>
                        <SelectContent>
                          {units.map(u => (
                            <SelectItem key={u.id} value={u.id}>{u.code}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Konversi ke Satuan Dasar</Label>
                      <Input
                        type="number"
                        value={unit.conversion_to_base}
                        onChange={(e) => updateProductUnit(index, 'conversion_to_base', Number(e.target.value))}
                        className="h-8"
                        min="0.01"
                        step="0.01"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Harga Jual</Label>
                      <Input
                        type="number"
                        value={unit.list_price_per_sell}
                        onChange={(e) => updateProductUnit(index, 'list_price_per_sell', Number(e.target.value))}
                        className="h-8"
                        min="0"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Harga Min (Guardrail)</Label>
                      <Input
                        type="number"
                        value={unit.min_price_per_sell ?? ''}
                        onChange={(e) => updateProductUnit(index, 'min_price_per_sell', e.target.value ? Number(e.target.value) : null)}
                        className="h-8"
                        placeholder="Opsional"
                        min="0"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Margin Min %</Label>
                      <Input
                        type="number"
                        value={unit.min_margin_percent ?? ''}
                        onChange={(e) => updateProductUnit(index, 'min_margin_percent', e.target.value ? Number(e.target.value) : null)}
                        className="h-8"
                        placeholder="Opsional"
                        min="0"
                      />
                    </div>
                    <div className="flex items-center space-x-2 pt-4">
                      <input
                        type="checkbox"
                        id={`default-${index}`}
                        checked={unit.is_default}
                        onChange={(e) => updateProductUnit(index, 'is_default', e.target.checked)}
                        className="rounded"
                      />
                      <Label htmlFor={`default-${index}`} className="text-xs">Default</Label>
                    </div>
                  </div>
                </div>
              ))}

              {formProductUnits.length === 0 && (
                <p className="text-sm text-gray-500 text-center py-4">
                  Belum ada satuan jual. Klik tombol "Tambah Satuan" untuk menambahkan.
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
