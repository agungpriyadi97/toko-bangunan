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
import { Plus, Pencil, Trash2, Loader2, Settings, Shield } from 'lucide-react'
import { formatRupiah } from '@/lib/utils'
import type { Product, PriceTier, Unit, ProductUnit } from '@/lib/supabase/types'
import bcrypt from 'bcryptjs'

interface ProductWithUnits extends Product {
  product_units: (ProductUnit & { sell_unit: Unit })[]
}

export default function PricingPage() {
  const [products, setProducts] = useState<ProductWithUnits[]>([])
  const [priceTiers, setPriceTiers] = useState<(PriceTier & { product: Product; sell_unit: Unit })[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [pinDialogOpen, setPinDialogOpen] = useState(false)
  const [editingTier, setEditingTier] = useState<PriceTier | null>(null)
  const [saving, setSaving] = useState(false)
  const [roundingStep, setRoundingStep] = useState<string>('none')
  const supabase = createClient()

  // Form state
  const [formProductId, setFormProductId] = useState<string>('')
  const [formSellUnitId, setFormSellUnitId] = useState<string>('')
  const [formMinQty, setFormMinQty] = useState<number>(1)
  const [formMaxQty, setFormMaxQty] = useState<number | null>(null)
  const [formPricePerSell, setFormPricePerSell] = useState<number>(0)
  const [formPin, setFormPin] = useState('')
  const [formConfirmPin, setFormConfirmPin] = useState('')
  const [pinError, setPinError] = useState('')

  const fetchData = async () => {
    setLoading(true)
    
    const { data: productsData } = await supabase
      .from('products')
      .select(`
        *,
        product_units(
          *,
          sell_unit:units(*)
        )
      `)
      .eq('is_active', true)
      .order('name')
    setProducts(productsData || [])

    const { data: tiersData } = await supabase
      .from('price_tiers')
      .select(`
        *,
        product:products(*),
        sell_unit:units(*)
      `)
      .order('min_qty')
    setPriceTiers(tiersData || [])

    const { data: settings } = await supabase
      .from('settings')
      .select('value')
      .eq('key', 'rounding_step')
      .single()
    if (settings) {
      setRoundingStep(settings.value)
    }

    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [])

  const selectedProduct = products.find(p => p.id === formProductId)
  const availableUnits = selectedProduct?.product_units.map(pu => pu.sell_unit) || []

  const openAddDialog = () => {
    setEditingTier(null)
    setFormProductId('')
    setFormSellUnitId('')
    setFormMinQty(1)
    setFormMaxQty(null)
    setFormPricePerSell(0)
    setDialogOpen(true)
  }

  const openEditDialog = (tier: PriceTier) => {
    setEditingTier(tier)
    setFormProductId(tier.product_id)
    setFormSellUnitId(tier.sell_unit_id)
    setFormMinQty(tier.min_qty)
    setFormMaxQty(tier.max_qty)
    setFormPricePerSell(tier.price_per_sell)
    setDialogOpen(true)
  }

  const handleSaveTier = async () => {
    if (!formProductId || !formSellUnitId || formMinQty <= 0 || formPricePerSell <= 0) {
      alert('Lengkapi semua field')
      return
    }

    setSaving(true)
    try {
      if (editingTier) {
        await supabase
          .from('price_tiers')
          .update({
            min_qty: formMinQty,
            max_qty: formMaxQty,
            price_per_sell: formPricePerSell
          })
          .eq('id', editingTier.id)
      } else {
        await supabase
          .from('price_tiers')
          .insert({
            product_id: formProductId,
            sell_unit_id: formSellUnitId,
            min_qty: formMinQty,
            max_qty: formMaxQty,
            price_per_sell: formPricePerSell
          })
      }
      setDialogOpen(false)
      fetchData()
    } catch (error) {
      console.error('Error saving tier:', error)
      alert('Terjadi kesalahan')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteTier = async (id: string) => {
    if (!confirm('Hapus tier harga ini?')) return
    await supabase.from('price_tiers').delete().eq('id', id)
    fetchData()
  }

  const handleSaveRounding = async () => {
    await supabase
      .from('settings')
      .upsert({ key: 'rounding_step', value: roundingStep })
    alert('Pengaturan pembulatan disimpan')
  }

  const handleSavePin = async () => {
    setPinError('')
    
    if (!formPin || formPin.length < 4) {
      setPinError('PIN minimal 4 digit')
      return
    }
    
    if (formPin !== formConfirmPin) {
      setPinError('Konfirmasi PIN tidak cocok')
      return
    }

    setSaving(true)
    try {
      const hash = await bcrypt.hash(formPin, 10)
      await supabase.rpc('set_admin_pin', { p_new_pin_hash: hash })
      setPinDialogOpen(false)
      setFormPin('')
      setFormConfirmPin('')
      alert('PIN Admin berhasil disimpan')
    } catch (error) {
      console.error('Error saving PIN:', error)
      alert('Terjadi kesalahan saat menyimpan PIN')
    } finally {
      setSaving(false)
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Harga & Tier</h1>
          <p className="text-gray-600">Kelola tier harga grosir dan pengaturan</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setPinDialogOpen(true)}>
            <Shield className="w-4 h-4 mr-2" />
            Set PIN Admin
          </Button>
          <Button onClick={openAddDialog}>
            <Plus className="w-4 h-4 mr-2" />
            Tambah Tier
          </Button>
        </div>
      </div>

      {/* Rounding Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Pengaturan Pembulatan
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-4">
            <div className="space-y-2">
              <Label>Pembulatan Rupiah</Label>
              <Select value={roundingStep} onValueChange={setRoundingStep}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Tanpa Pembulatan</SelectItem>
                  <SelectItem value="100">Pembulatan 100</SelectItem>
                  <SelectItem value="500">Pembulatan 500</SelectItem>
                  <SelectItem value="1000">Pembulatan 1000</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleSaveRounding}>Simpan</Button>
          </div>
          <p className="text-sm text-gray-500 mt-2">
            Pembulatan diterapkan pada grand total transaksi
          </p>
        </CardContent>
      </Card>

      {/* Price Tiers Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Produk</TableHead>
                <TableHead>Satuan</TableHead>
                <TableHead className="text-right">Min Qty</TableHead>
                <TableHead className="text-right">Max Qty</TableHead>
                <TableHead className="text-right">Harga</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {priceTiers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-gray-500 py-8">
                    Belum ada tier harga grosir
                  </TableCell>
                </TableRow>
              ) : (
                priceTiers.map((tier) => (
                  <TableRow key={tier.id}>
                    <TableCell className="font-medium">{tier.product?.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{tier.sell_unit?.code}</Badge>
                    </TableCell>
                    <TableCell className="text-right">{tier.min_qty}</TableCell>
                    <TableCell className="text-right">{tier.max_qty || '∞'}</TableCell>
                    <TableCell className="text-right">{formatRupiah(tier.price_per_sell)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => openEditDialog(tier)}>
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDeleteTier(tier.id)}>
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Tier Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingTier ? 'Edit Tier Harga' : 'Tambah Tier Harga'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Produk</Label>
              <Select value={formProductId} onValueChange={(v) => { setFormProductId(v); setFormSellUnitId('') }}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih produk" />
                </SelectTrigger>
                <SelectContent>
                  {products.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Satuan Jual</Label>
              <Select value={formSellUnitId} onValueChange={setFormSellUnitId} disabled={!formProductId}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih satuan" />
                </SelectTrigger>
                <SelectContent>
                  {availableUnits.map(u => (
                    <SelectItem key={u.id} value={u.id}>{u.name} ({u.code})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Qty Minimum</Label>
                <Input type="number" value={formMinQty} onChange={(e) => setFormMinQty(Number(e.target.value))} min="1" />
              </div>
              <div className="space-y-2">
                <Label>Qty Maksimum (Kosong = ∞)</Label>
                <Input type="number" value={formMaxQty ?? ''} onChange={(e) => setFormMaxQty(e.target.value ? Number(e.target.value) : null)} min="1" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Harga per Satuan</Label>
              <Input type="number" value={formPricePerSell} onChange={(e) => setFormPricePerSell(Number(e.target.value))} min="0" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
            <Button onClick={handleSaveTier} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PIN Dialog */}
      <Dialog open={pinDialogOpen} onOpenChange={setPinDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set PIN Admin</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>PIN Baru</Label>
              <Input type="password" value={formPin} onChange={(e) => setFormPin(e.target.value)} placeholder="Minimal 4 digit" />
            </div>
            <div className="space-y-2">
              <Label>Konfirmasi PIN</Label>
              <Input type="password" value={formConfirmPin} onChange={(e) => setFormConfirmPin(e.target.value)} placeholder="Ulangi PIN" />
            </div>
            {pinError && <p className="text-sm text-red-500">{pinError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPinDialogOpen(false)}>Batal</Button>
            <Button onClick={handleSavePin} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Simpan PIN
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
