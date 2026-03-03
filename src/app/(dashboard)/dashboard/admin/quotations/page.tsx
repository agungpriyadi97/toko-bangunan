'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Loader2, Search, Eye, FileText, ArrowRight } from 'lucide-react'
import { formatRupiah, formatDateTime, getStatusColor, getStatusLabel } from '@/lib/utils'
import { useRouter } from 'next/navigation'
import type { Quotation, Customer, QuotationItem, Product, ServiceItem, Unit } from '@/lib/supabase/types'

interface QuotationWithDetails extends Quotation {
  customer?: Customer
  items: (QuotationItem & { product?: Product; service_item?: ServiceItem })[]
}

export default function QuotationsPage() {
  const [quotations, setQuotations] = useState<QuotationWithDetails[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [products, setProducts] = useState<(Product & { product_units: { sell_unit_id: string; sell_unit: Unit; list_price_per_sell: number }[] })[]>([])
  const [services, setServices] = useState<ServiceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formCustomerId, setFormCustomerId] = useState<string>('')
  const [formNotes, setFormNotes] = useState('')
  const [formItems, setFormItems] = useState<{ item_type: 'product' | 'service'; product_id?: string; service_item_id?: string; sell_unit_id?: string; qty_input: number; unit_price: number }[]>([])
  const supabase = createClient()
  const router = useRouter()

  const fetchData = async () => {
    setLoading(true)
    
    const { data: quotationsData } = await supabase
      .from('quotations')
      .select(`
        *,
        customer:customers(*),
        items:quotation_items(
          *,
          product:products(*),
          service_item:service_items(*)
        )
      `)
      .order('created_at', { ascending: false })
    setQuotations(quotationsData || [])

    const { data: customersData } = await supabase.from('customers').select('*').order('name')
    setCustomers(customersData || [])

    const { data: productsData } = await supabase
      .from('products')
      .select(`*, product_units(sell_unit_id, list_price_per_sell, sell_unit:units(*))`)
      .eq('is_active', true)
    setProducts(productsData || [])

    const { data: servicesData } = await supabase.from('service_items').select('*').eq('is_active', true)
    setServices(servicesData || [])

    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [])

  const openAddDialog = () => {
    setFormCustomerId('')
    setFormNotes('')
    setFormItems([])
    setDialogOpen(true)
  }

  const addItem = (type: 'product' | 'service') => {
    if (type === 'product') {
      const product = products[0]
      const unit = product?.product_units?.[0]
      setFormItems([...formItems, {
        item_type: 'product',
        product_id: product?.id,
        sell_unit_id: unit?.sell_unit_id,
        qty_input: 1,
        unit_price: unit?.list_price_per_sell || 0
      }])
    } else {
      const service = services[0]
      setFormItems([...formItems, {
        item_type: 'service',
        service_item_id: service?.id,
        qty_input: 1,
        unit_price: service?.default_price || 0
      }])
    }
  }

  const updateItem = (index: number, field: string, value: string | number) => {
    const updated = [...formItems]
    updated[index] = { ...updated[index], [field]: value }
    
    // Auto-fill price when product/service changes
    if (field === 'product_id') {
      const product = products.find(p => p.id === value)
      const unit = product?.product_units?.[0]
      updated[index].sell_unit_id = unit?.sell_unit_id
      updated[index].unit_price = unit?.list_price_per_sell || 0
    }
    if (field === 'service_item_id') {
      const service = services.find(s => s.id === value)
      updated[index].unit_price = service?.default_price || 0
    }
    if (field === 'sell_unit_id') {
      const product = products.find(p => p.id === updated[index].product_id)
      const unit = product?.product_units?.find(u => u.sell_unit_id === value)
      updated[index].unit_price = unit?.list_price_per_sell || 0
    }
    
    setFormItems(updated)
  }

  const removeItem = (index: number) => {
    setFormItems(formItems.filter((_, i) => i !== index))
  }

  const calculateTotal = () => {
    return formItems.reduce((sum, item) => sum + (item.qty_input * item.unit_price), 0)
  }

  const handleSave = async () => {
    if (formItems.length === 0) {
      alert('Tambahkan minimal 1 item')
      return
    }

    setSaving(true)
    try {
      // Generate quote number
      const today = new Date()
      const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '')
      const { data: lastQuote } = await supabase
        .from('quotations')
        .select('quote_no')
        .like('quote_no', `Q-${dateStr}%`)
        .order('quote_no', { ascending: false })
        .limit(1)
      
      let seq = 1
      if (lastQuote && lastQuote[0]) {
        seq = parseInt(lastQuote[0].quote_no.slice(-4)) + 1
      }
      const quoteNo = `Q-${dateStr}-${seq.toString().padStart(4, '0')}`

      const subtotal = calculateTotal()

      // Insert quotation
      const { data: quotation } = await supabase
        .from('quotations')
        .insert({
          quote_no: quoteNo,
          customer_id: formCustomerId || null,
          notes: formNotes || null,
          subtotal,
          grand_total: subtotal
        })
        .select()
        .single()

      if (quotation) {
        // Insert items
        await supabase
          .from('quotation_items')
          .insert(
            formItems.map(item => ({
              quotation_id: quotation.id,
              item_type: item.item_type,
              product_id: item.product_id || null,
              service_item_id: item.service_item_id || null,
              sell_unit_id: item.sell_unit_id || null,
              qty_input: item.qty_input,
              unit_price: item.unit_price,
              subtotal: item.qty_input * item.unit_price
            }))
          )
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

  const updateStatus = async (id: string, status: Quotation['status']) => {
    await supabase.from('quotations').update({ status }).eq('id', id)
    fetchData()
  }

  const convertToTransaction = (quotation: QuotationWithDetails) => {
    // Store quotation data in sessionStorage for POS to pick up
    sessionStorage.setItem('convertQuotation', JSON.stringify({
      quotation_id: quotation.id,
      customer_id: quotation.customer_id,
      notes: quotation.notes,
      items: quotation.items.map(item => ({
        item_type: item.item_type,
        product_id: item.product_id,
        service_item_id: item.service_item_id,
        sell_unit_id: item.sell_unit_id,
        qty_input: item.qty_input,
        unit_price: item.unit_price
      }))
    }))
    router.push('/dashboard/cashier')
  }

  const filteredQuotations = quotations.filter(q =>
    q.quote_no.toLowerCase().includes(search.toLowerCase()) ||
    (q.customer?.name.toLowerCase().includes(search.toLowerCase()) ?? false)
  )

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
          <h1 className="text-2xl font-bold text-gray-900">Penawaran / PO</h1>
          <p className="text-gray-600">Kelola penawaran harga</p>
        </div>
        <Button onClick={openAddDialog}>
          <Plus className="w-4 h-4 mr-2" />
          Buat Penawaran
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Cari nomor atau pelanggan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>No. Penawaran</TableHead>
                <TableHead>Pelanggan</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Tanggal</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredQuotations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-gray-500 py-8">
                    <FileText className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                    Tidak ada penawaran
                  </TableCell>
                </TableRow>
              ) : (
                filteredQuotations.map((q) => (
                  <TableRow key={q.id}>
                    <TableCell className="font-medium">{q.quote_no}</TableCell>
                    <TableCell>{q.customer?.name || '-'}</TableCell>
                    <TableCell>{formatRupiah(q.grand_total)}</TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(q.status)}>
                        {getStatusLabel(q.status)}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatDateTime(q.created_at)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        {q.status !== 'converted' && q.status !== 'rejected' && (
                          <>
                            <Button variant="outline" size="sm" onClick={() => updateStatus(q.id, 'approved')}>
                              Setujui
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => convertToTransaction(q)}>
                              <ArrowRight className="w-4 h-4 mr-1" />
                              Konversi
                            </Button>
                          </>
                        )}
                        {q.status === 'approved' && (
                          <Button variant="outline" size="sm" onClick={() => convertToTransaction(q)}>
                            <ArrowRight className="w-4 h-4 mr-1" />
                            Konversi
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Buat Penawaran Baru</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Pelanggan</Label>
                <Select value={formCustomerId} onValueChange={setFormCustomerId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih pelanggan (opsional)" />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Catatan</Label>
                <Input value={formNotes} onChange={(e) => setFormNotes(e.target.value)} placeholder="Catatan (opsional)" />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Item</Label>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => addItem('product')}>+ Produk</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => addItem('service')}>+ Jasa</Button>
                </div>
              </div>

              {formItems.map((item, index) => (
                <div key={index} className="p-3 border rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge variant="outline">{item.item_type === 'product' ? 'Produk' : 'Jasa'}</Badge>
                    <Button type="button" variant="ghost" size="sm" onClick={() => removeItem(index)}>×</Button>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {item.item_type === 'product' ? (
                      <>
                        <Select value={item.product_id} onValueChange={(v) => updateItem(index, 'product_id', v)}>
                          <SelectTrigger className="col-span-2"><SelectValue placeholder="Pilih produk" /></SelectTrigger>
                          <SelectContent>
                            {products.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <Select value={item.sell_unit_id} onValueChange={(v) => updateItem(index, 'sell_unit_id', v)}>
                          <SelectTrigger><SelectValue placeholder="Satuan" /></SelectTrigger>
                          <SelectContent>
                            {products.find(p => p.id === item.product_id)?.product_units?.map(u => (
                              <SelectItem key={u.sell_unit_id} value={u.sell_unit_id}>{u.sell_unit?.code || u.sell_unit_id}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </>
                    ) : (
                      <Select value={item.service_item_id} onValueChange={(v) => updateItem(index, 'service_item_id', v)}>
                        <SelectTrigger className="col-span-3"><SelectValue placeholder="Pilih jasa" /></SelectTrigger>
                        <SelectContent>
                          {services.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    )}
                    <Input type="number" value={item.qty_input} onChange={(e) => updateItem(index, 'qty_input', Number(e.target.value))} min="0.01" step="0.01" />
                    <Input type="number" value={item.unit_price} onChange={(e) => updateItem(index, 'unit_price', Number(e.target.value))} min="0" />
                  </div>
                </div>
              ))}

              <div className="flex justify-end">
                <p className="text-lg font-semibold">Total: {formatRupiah(calculateTotal())}</p>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Simpan Draft
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
