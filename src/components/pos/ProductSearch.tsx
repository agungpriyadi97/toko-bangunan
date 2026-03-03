'use client'

import { useState, useCallback, useEffect } from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Search, Package, Wrench, Plus } from 'lucide-react'
import { formatCurrency } from '@/lib/utils'
import type { ProductWithRelations, ServiceItemWithUnit, CartItem } from '@/types'
import { useCart } from '@/lib/hooks/useCart'

interface ProductSearchProps {
  onProductSelect?: (item: CartItem) => void
}

export function ProductSearch({ onProductSelect }: ProductSearchProps) {
  const [search, setSearch] = useState('')
  const [products, setProducts] = useState<ProductWithRelations[]>([])
  const [services, setServices] = useState<ServiceItemWithUnit[]>([])
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('products')
  
  const addItem = useCart((state) => state.addItem)

  const fetchData = useCallback(async (searchTerm: string) => {
    if (!searchTerm.trim()) {
      setProducts([])
      setServices([])
      return
    }
    
    setLoading(true)
    try {
      const [productsRes, servicesRes] = await Promise.all([
        fetch(`/api/products?search=${encodeURIComponent(searchTerm)}&limit=20`),
        fetch(`/api/services?search=${encodeURIComponent(searchTerm)}&limit=10`)
      ])
      
      const productsData = await productsRes.json()
      const servicesData = await servicesRes.json()
      
      setProducts(productsData.products || [])
      setServices(servicesData.services || [])
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData(search)
    }, 300)
    
    return () => clearTimeout(timer)
  }, [search, fetchData])

  const handleProductClick = (product: ProductWithRelations, unitId: string) => {
    const sellUnit = product.sellUnits.find(u => u.unitId === unitId)
    if (!sellUnit) return
    
    const item: Omit<CartItem, 'id'> = {
      itemType: 'product',
      productId: product.id,
      productUnitId: sellUnit.id,
      unitId: sellUnit.unitId,
      itemName: product.name,
      sku: product.sku,
      quantity: 1,
      quantityBase: sellUnit.conversionToBase,
      conversionToBase: sellUnit.conversionToBase,
      unitName: sellUnit.unit.name,
      listPrice: sellUnit.listPrice,
      unitPrice: sellUnit.listPrice,
      finalPrice: sellUnit.listPrice,
      discountPercent: 0,
      subtotal: sellUnit.listPrice,
      minPricePerSell: sellUnit.minPricePerSell ?? undefined,
      minMarginPercent: sellUnit.minMarginPercent ?? undefined,
      requiresAdminApproval: false,
      availableStock: product.inventory?.quantityBase
    }
    
    if (onProductSelect) {
      onProductSelect({ ...item, id: '' })
    } else {
      addItem(item)
    }
  }

  const handleServiceClick = (service: ServiceItemWithUnit) => {
    const item: Omit<CartItem, 'id'> = {
      itemType: 'service',
      serviceItemId: service.id,
      unitId: service.unitId,
      itemName: service.name,
      sku: service.code,
      quantity: 1,
      quantityBase: 0,
      conversionToBase: 0,
      unitName: service.unit.name,
      listPrice: service.basePrice,
      unitPrice: service.basePrice,
      finalPrice: service.basePrice,
      discountPercent: 0,
      subtotal: service.basePrice,
      minPricePerSell: service.minPrice ?? undefined,
      requiresAdminApproval: false
    }
    
    if (onProductSelect) {
      onProductSelect({ ...item, id: '' })
    } else {
      addItem(item)
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Search Input */}
      <div className="p-4 border-b">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Cari produk atau jasa..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Results */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
        <TabsList className="mx-4 mt-2">
          <TabsTrigger value="products" className="gap-2">
            <Package className="h-4 w-4" />
            Produk ({products.length})
          </TabsTrigger>
          <TabsTrigger value="services" className="gap-2">
            <Wrench className="h-4 w-4" />
            Jasa ({services.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="products" className="flex-1 m-0">
          <ScrollArea className="h-full">
            {loading ? (
              <div className="p-4 text-center text-muted-foreground">
                Mencari...
              </div>
            ) : products.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground">
                {search ? 'Tidak ada produk ditemukan' : 'Ketik untuk mencari produk'}
              </div>
            ) : (
              <div className="p-4 space-y-2">
                {products.map((product) => (
                  <div
                    key={product.id}
                    className="border rounded-lg p-3 hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium truncate">{product.name}</span>
                          {product.inventory && product.inventory.quantityBase <= product.minStock && (
                            <Badge variant="destructive" className="text-xs">
                              Stok Rendah
                            </Badge>
                          )}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          {product.sku} • {product.category.name}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {product.sellUnits.map((unit) => (
                        <Button
                          key={unit.id}
                          size="sm"
                          variant="outline"
                          className="gap-1"
                          onClick={() => handleProductClick(product, unit.unitId)}
                        >
                          <Plus className="h-3 w-3" />
                          {unit.unit.name} - {formatCurrency(unit.listPrice)}
                        </Button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </TabsContent>

        <TabsContent value="services" className="flex-1 m-0">
          <ScrollArea className="h-full">
            {loading ? (
              <div className="p-4 text-center text-muted-foreground">
                Mencari...
              </div>
            ) : services.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground">
                {search ? 'Tidak ada jasa ditemukan' : 'Ketik untuk mencari jasa'}
              </div>
            ) : (
              <div className="p-4 space-y-2">
                {services.map((service) => (
                  <div
                    key={service.id}
                    className="border rounded-lg p-3 hover:bg-gray-50 transition-colors cursor-pointer"
                    onClick={() => handleServiceClick(service)}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium">{service.name}</div>
                        <div className="text-sm text-muted-foreground">
                          {service.code} • {service.unit.name}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-medium">{formatCurrency(service.basePrice)}</div>
                        <Button size="sm" variant="ghost" className="h-8 w-8 p-0">
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </div>
  )
}
