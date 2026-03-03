import { db } from './db'
import type { 
  ProductWithRelations, 
  ProductUnitWithUnit,
  TransactionWithItems,
  QuotationWithItems,
  ServiceItemWithUnit,
  RoundingStep,
  AppSettings
} from '@/types'
import { 
  generateTransactionNo, 
  roundAmount, 
  calculateRounding,
  hashPin,
  verifyPin
} from './utils'
import { DEFAULT_SETTINGS } from './constants'

// ==================== Settings ====================

export async function getSettings(): Promise<AppSettings> {
  const settings = await db.setting.findMany()
  const settingsMap = new Map(settings.map(s => [s.key, s.value]))
  
  return {
    adminPinHash: settingsMap.get('adminPinHash') || null,
    roundingStep: (settingsMap.get('roundingStep') || DEFAULT_SETTINGS.roundingStep) as RoundingStep,
    storeName: settingsMap.get('storeName') || DEFAULT_SETTINGS.storeName,
    storeAddress: settingsMap.get('storeAddress') || DEFAULT_SETTINGS.storeAddress,
    storePhone: settingsMap.get('storePhone') || DEFAULT_SETTINGS.storePhone,
  }
}

export async function setSetting(key: string, value: string): Promise<void> {
  await db.setting.upsert({
    where: { key },
    update: { value },
    create: { key, value }
  })
}

export async function setAdminPin(pin: string): Promise<void> {
  const hash = await hashPin(pin)
  await setSetting('adminPinHash', hash)
}

export async function verifyAdminPin(pin: string): Promise<boolean> {
  const settings = await getSettings()
  if (!settings.adminPinHash) return false
  return verifyPin(pin, settings.adminPinHash)
}

// ==================== Products ====================

export async function getProductsWithRelations(
  search?: string,
  categoryId?: string,
  isActive?: boolean
): Promise<ProductWithRelations[]> {
  const where: Record<string, unknown> = {}
  
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { sku: { contains: search } },
      { barcode: { contains: search } }
    ]
  }
  
  if (categoryId) {
    where.categoryId = categoryId
  }
  
  if (isActive !== undefined) {
    where.isActive = isActive
  }
  
  const products = await db.product.findMany({
    where,
    include: {
      category: true,
      baseStockUnit: true,
      sellUnits: {
        include: { unit: true },
        where: { isActive: true }
      },
      inventory: true,
      priceTiers: {
        where: { isActive: true },
        orderBy: { minQty: 'asc' }
      }
    },
    orderBy: { name: 'asc' }
  })
  
  return products as ProductWithRelations[]
}

export async function getProductById(id: string): Promise<ProductWithRelations | null> {
  const product = await db.product.findUnique({
    where: { id },
    include: {
      category: true,
      baseStockUnit: true,
      sellUnits: {
        include: { unit: true }
      },
      inventory: true,
      priceTiers: {
        where: { isActive: true },
        orderBy: { minQty: 'asc' }
      }
    }
  })
  
  return product as ProductWithRelations | null
}

export async function getProductBySku(sku: string): Promise<ProductWithRelations | null> {
  const product = await db.product.findUnique({
    where: { sku },
    include: {
      category: true,
      baseStockUnit: true,
      sellUnits: {
        include: { unit: true },
        where: { isActive: true }
      },
      inventory: true,
      priceTiers: {
        where: { isActive: true },
        orderBy: { minQty: 'asc' }
      }
    }
  })
  
  return product as ProductWithRelations | null
}

export async function getProductByBarcode(barcode: string): Promise<ProductWithRelations | null> {
  const product = await db.product.findFirst({
    where: { barcode },
    include: {
      category: true,
      baseStockUnit: true,
      sellUnits: {
        include: { unit: true },
        where: { isActive: true }
      },
      inventory: true,
      priceTiers: {
        where: { isActive: true },
        orderBy: { minQty: 'asc' }
      }
    }
  })
  
  return product as ProductWithRelations | null
}

// ==================== Inventory ====================

export async function getInventory(productId: string): Promise<number> {
  const inventory = await db.inventory.findUnique({
    where: { productId }
  })
  return inventory?.quantityBase || 0
}

export async function updateInventory(
  productId: string,
  quantityBase: number,
  movementType: string,
  referenceType?: string,
  referenceId?: string,
  notes?: string,
  userId?: string
): Promise<void> {
  // Update inventory
  await db.inventory.upsert({
    where: { productId },
    update: {
      quantityBase: { increment: quantityBase }
    },
    create: {
      productId,
      quantityBase
    }
  })
  
  // Record movement
  await db.stockMovement.create({
    data: {
      productId,
      quantityBase,
      movementType,
      referenceType,
      referenceId,
      notes,
      userId: userId || 'system'
    }
  })
}

export async function checkStock(productId: string, quantityBase: number): Promise<boolean> {
  const currentStock = await getInventory(productId)
  return currentStock >= quantityBase
}

export async function getLowStockProducts(): Promise<ProductWithRelations[]> {
  const products = await db.product.findMany({
    where: { isActive: true },
    include: {
      category: true,
      baseStockUnit: true,
      sellUnits: {
        include: { unit: true },
        where: { isActive: true }
      },
      inventory: true
    }
  })
  
  return products.filter(p => {
    const currentStock = p.inventory?.quantityBase || 0
    return currentStock <= p.minStock
  }) as ProductWithRelations[]
}

// ==================== Price Tiers ====================

export async function getMatchingPriceTier(
  productId: string,
  productUnitId: string,
  quantity: number
): Promise<number | null> {
  const tier = await db.priceTier.findFirst({
    where: {
      productId,
      productUnitId,
      isActive: true,
      minQty: { lte: quantity },
      OR: [
        { maxQty: null },
        { maxQty: { gte: quantity } }
      ]
    },
    orderBy: { minQty: 'desc' }
  })
  
  return tier?.pricePerUnit || null
}

// ==================== Service Items ====================

export async function getServiceItems(
  search?: string,
  isActive?: boolean
): Promise<ServiceItemWithUnit[]> {
  const where: Record<string, unknown> = {}
  
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { code: { contains: search } }
    ]
  }
  
  if (isActive !== undefined) {
    where.isActive = isActive
  }
  
  const services = await db.serviceItem.findMany({
    where,
    include: { unit: true },
    orderBy: { name: 'asc' }
  })
  
  return services as ServiceItemWithUnit[]
}

export async function getServiceItemByCode(code: string): Promise<ServiceItemWithUnit | null> {
  const service = await db.serviceItem.findUnique({
    where: { code },
    include: { unit: true }
  })
  
  return service as ServiceItemWithUnit | null
}

// ==================== Transactions ====================

export async function createTransaction(
  data: {
    items: {
      itemType: string
      productId?: string
      serviceItemId?: string
      productUnitId?: string
      unitId: string
      itemName: string
      sku?: string
      quantity: number
      quantityBase: number
      unitPrice: number
      finalPrice: number
      discountPercent: number
      subtotal: number
      notes?: string
    }[]
    customerId?: string
    customerName?: string
    cashierId: string
    paymentMethod: string
    cashReceived?: number
    status: string
    notes?: string
    idempotencyKey: string
  }
): Promise<TransactionWithItems> {
  const settings = await getSettings()
  
  // Calculate totals
  const subtotal = data.items.reduce((sum, item) => sum + item.subtotal, 0)
  const roundingAmount = calculateRounding(subtotal, settings.roundingStep)
  const grandTotal = roundAmount(subtotal, settings.roundingStep)
  
  // Calculate paid and remaining
  let paidAmount = 0
  let remainingAmount = grandTotal
  
  if (data.status === 'paid') {
    paidAmount = grandTotal
    remainingAmount = 0
  } else if (data.status === 'partial' && data.cashReceived) {
    paidAmount = data.cashReceived
    remainingAmount = grandTotal - data.cashReceived
  }
  
  // Create transaction in a transaction
  const result = await db.$transaction(async (tx) => {
    // Check idempotency
    const existingKey = await tx.idempotencyKey.findUnique({
      where: { key: data.idempotencyKey }
    })
    
    if (existingKey) {
      const existingTransaction = await tx.transaction.findUnique({
        where: { id: existingKey.response },
        include: {
          items: {
            include: {
              product: true,
              serviceItem: true,
              productUnit: { include: { unit: true } },
              unit: true
            }
          },
          payments: true,
          customer: true,
          cashier: true
        }
      })
      return existingTransaction as TransactionWithItems
    }
    
    // Generate transaction number
    const transactionNo = generateTransactionNo('TRX')
    
    // Create transaction
    const transaction = await tx.transaction.create({
      data: {
        transactionNo,
        customerId: data.customerId,
        customerName: data.customerName,
        cashierId: data.cashierId,
        status: data.status,
        subtotal,
        discountAmount: 0,
        taxAmount: 0,
        roundingAmount,
        grandTotal,
        paidAmount,
        remainingAmount,
        paymentMethod: data.paymentMethod,
        notes: data.notes,
        items: {
          create: data.items.map(item => ({
            itemType: item.itemType,
            productId: item.productId,
            serviceItemId: item.serviceItemId,
            productUnitId: item.productUnitId,
            unitId: item.unitId,
            itemName: item.itemName,
            sku: item.sku,
            quantity: item.quantity,
            quantityBase: item.quantityBase,
            unitPrice: item.unitPrice,
            finalPrice: item.finalPrice,
            discountPercent: item.discountPercent,
            subtotal: item.subtotal,
            notes: item.notes
          }))
        },
        payments: data.status !== 'credit' ? {
          create: {
            amount: paidAmount,
            paymentMethod: data.paymentMethod,
            notes: data.status === 'paid' ? 'Pembayaran penuh' : 'Pembayaran sebagian'
          }
        } : undefined
      },
      include: {
        items: {
          include: {
            product: true,
            serviceItem: true,
            productUnit: { include: { unit: true } },
            unit: true
          }
        },
        payments: true,
        customer: true,
        cashier: true
      }
    })
    
    // Update stock for product items
    for (const item of data.items) {
      if (item.itemType === 'product' && item.productId && item.quantityBase > 0) {
        // Check stock
        const inventory = await tx.inventory.findUnique({
          where: { productId: item.productId }
        })
        
        if (!inventory || inventory.quantityBase < item.quantityBase) {
          throw new Error(`Stok tidak cukup untuk ${item.itemName}`)
        }
        
        // Deduct stock
        await tx.inventory.update({
          where: { productId: item.productId },
          data: {
            quantityBase: { decrement: item.quantityBase }
          }
        })
        
        // Record stock movement
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            quantityBase: -item.quantityBase,
            movementType: 'sale',
            referenceType: 'transaction',
            referenceId: transaction.id,
            userId: data.cashierId
          }
        })
      }
    }
    
    // Store idempotency key
    const expiresAt = new Date()
    expiresAt.setHours(expiresAt.getHours() + 1)
    
    await tx.idempotencyKey.create({
      data: {
        key: data.idempotencyKey,
        response: transaction.id,
        expiresAt
      }
    })
    
    return transaction as TransactionWithItems
  })
  
  return result
}

export async function getTransactions(
  page: number = 1,
  pageSize: number = 20,
  filters?: {
    search?: string
    status?: string
    customerId?: string
    startDate?: Date
    endDate?: Date
  }
): Promise<{ items: TransactionWithItems[]; total: number }> {
  const skip = (page - 1) * pageSize
  const where: Record<string, unknown> = {}
  
  if (filters) {
    if (filters.search) {
      where.OR = [
        { transactionNo: { contains: filters.search } },
        { customerName: { contains: filters.search } }
      ]
    }
    
    if (filters.status) {
      where.status = filters.status
    }
    
    if (filters.customerId) {
      where.customerId = filters.customerId
    }
    
    if (filters.startDate || filters.endDate) {
      where.createdAt = {}
      if (filters.startDate) {
        where.createdAt.gte = filters.startDate
      }
      if (filters.endDate) {
        where.createdAt.lte = filters.endDate
      }
    }
  }
  
  const [items, total] = await Promise.all([
    db.transaction.findMany({
      where,
      include: {
        items: {
          include: {
            product: true,
            serviceItem: true,
            productUnit: { include: { unit: true } },
            unit: true
          }
        },
        payments: true,
        customer: true,
        cashier: true
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize
    }),
    db.transaction.count({ where })
  ])
  
  return { items: items as TransactionWithItems[], total }
}

export async function getTransactionById(id: string): Promise<TransactionWithItems | null> {
  const transaction = await db.transaction.findUnique({
    where: { id },
    include: {
      items: {
        include: {
          product: true,
          serviceItem: true,
          productUnit: { include: { unit: true } },
          unit: true
        }
      },
      payments: true,
      customer: true,
      cashier: true
    }
  })
  
  return transaction as TransactionWithItems | null
}

export async function recordPayment(
  transactionId: string,
  amount: number,
  paymentMethod: string,
  referenceNo?: string,
  notes?: string
): Promise<TransactionWithItems> {
  const result = await db.$transaction(async (tx) => {
    // Get transaction
    const transaction = await tx.transaction.findUnique({
      where: { id: transactionId }
    })
    
    if (!transaction) {
      throw new Error('Transaksi tidak ditemukan')
    }
    
    // Create payment
    await tx.transactionPayment.create({
      data: {
        transactionId,
        amount,
        paymentMethod,
        referenceNo,
        notes
      }
    })
    
    // Update transaction
    const newPaidAmount = transaction.paidAmount + amount
    const newRemainingAmount = transaction.remainingAmount - amount
    const newStatus = newRemainingAmount <= 0 ? 'paid' : 'partial'
    
    const updated = await tx.transaction.update({
      where: { id: transactionId },
      data: {
        paidAmount: newPaidAmount,
        remainingAmount: Math.max(0, newRemainingAmount),
        status: newStatus
      },
      include: {
        items: {
          include: {
            product: true,
            serviceItem: true,
            productUnit: { include: { unit: true } },
            unit: true
          }
        },
        payments: true,
        customer: true,
        cashier: true
      }
    })
    
    return updated as TransactionWithItems
  })
  
  return result
}

// ==================== Quotations ====================

export async function getQuotations(
  page: number = 1,
  pageSize: number = 20,
  filters?: {
    search?: string
    status?: string
    customerId?: string
    startDate?: Date
    endDate?: Date
  }
): Promise<{ items: QuotationWithItems[]; total: number }> {
  const skip = (page - 1) * pageSize
  const where: Record<string, unknown> = {}
  
  if (filters) {
    if (filters.search) {
      where.OR = [
        { quotationNo: { contains: filters.search } },
        { customerName: { contains: filters.search } }
      ]
    }
    
    if (filters.status) {
      where.status = filters.status
    }
    
    if (filters.customerId) {
      where.customerId = filters.customerId
    }
    
    if (filters.startDate || filters.endDate) {
      where.createdAt = {}
      if (filters.startDate) {
        where.createdAt.gte = filters.startDate
      }
      if (filters.endDate) {
        where.createdAt.lte = filters.endDate
      }
    }
  }
  
  const [items, total] = await Promise.all([
    db.quotation.findMany({
      where,
      include: {
        items: {
          include: {
            product: true,
            serviceItem: true,
            productUnit: { include: { unit: true } },
            unit: true
          }
        },
        customer: true,
        createdBy: true
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize
    }),
    db.quotation.count({ where })
  ])
  
  return { items: items as QuotationWithItems[], total }
}

export async function getQuotationById(id: string): Promise<QuotationWithItems | null> {
  const quotation = await db.quotation.findUnique({
    where: { id },
    include: {
      items: {
        include: {
          product: true,
          serviceItem: true,
          productUnit: { include: { unit: true } },
          unit: true
        }
      },
      customer: true,
      createdBy: true
    }
  })
  
  return quotation as QuotationWithItems | null
}

export async function createQuotation(data: {
  customerId?: string
  customerName: string
  validUntil?: Date
  notes?: string
  items: {
    itemType: string
    productId?: string
    serviceItemId?: string
    productUnitId?: string
    unitId: string
    itemName: string
    sku?: string
    quantity: number
    unitPrice: number
    discountPercent: number
    subtotal: number
    notes?: string
  }[]
  createdById: string
}): Promise<QuotationWithItems> {
  const quotationNo = generateTransactionNo('QTN')
  const subtotal = data.items.reduce((sum, item) => sum + item.subtotal, 0)
  
  const quotation = await db.quotation.create({
    data: {
      quotationNo,
      customerId: data.customerId,
      customerName: data.customerName,
      validUntil: data.validUntil,
      notes: data.notes,
      subtotal,
      discountAmount: 0,
      taxAmount: 0,
      grandTotal: subtotal,
      createdById: data.createdById,
      items: {
        create: data.items
      }
    },
    include: {
      items: {
        include: {
          product: true,
          serviceItem: true,
          productUnit: { include: { unit: true } },
          unit: true
        }
      },
      customer: true,
      createdBy: true
    }
  })
  
  return quotation as QuotationWithItems
}

export async function updateQuotationStatus(
  id: string,
  status: string
): Promise<QuotationWithItems> {
  const quotation = await db.quotation.update({
    where: { id },
    data: { status },
    include: {
      items: {
        include: {
          product: true,
          serviceItem: true,
          productUnit: { include: { unit: true } },
          unit: true
        }
      },
      customer: true,
      createdBy: true
    }
  })
  
  return quotation as QuotationWithItems
}

// ==================== Dashboard Stats ====================

export async function getDashboardStats(): Promise<{
  todaySales: number
  todayTransactions: number
  pendingAr: number
  lowStockCount: number
  totalProducts: number
  totalCustomers: number
}> {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)
  
  const [todayTransactions, pendingAr, lowStockProducts, totalProducts, totalCustomers] = await Promise.all([
    db.transaction.findMany({
      where: {
        createdAt: {
          gte: today,
          lt: tomorrow
        }
      },
      select: { grandTotal: true }
    }),
    db.transaction.aggregate({
      where: {
        status: { in: ['partial', 'credit'] }
      },
      _sum: { remainingAmount: true }
    }),
    db.product.findMany({
      where: { isActive: true },
      include: { inventory: true }
    }),
    db.product.count({ where: { isActive: true } }),
    db.customer.count({ where: { isActive: true } })
  ])
  
  const lowStock = lowStockProducts.filter(p => {
    const currentStock = p.inventory?.quantityBase || 0
    return currentStock <= p.minStock
  })
  
  return {
    todaySales: todayTransactions.reduce((sum, t) => sum + t.grandTotal, 0),
    todayTransactions: todayTransactions.length,
    pendingAr: pendingAr._sum.remainingAmount || 0,
    lowStockCount: lowStock.length,
    totalProducts,
    totalCustomers
  }
}

// ==================== Reports ====================

export async function getSalesReport(
  startDate: Date,
  endDate: Date
): Promise<{
  date: string
  totalSales: number
  totalTransactions: number
  cashSales: number
  transferSales: number
  creditSales: number
}[]> {
  const transactions = await db.transaction.findMany({
    where: {
      createdAt: {
        gte: startDate,
        lte: endDate
      }
    },
    select: {
      createdAt: true,
      grandTotal: true,
      paymentMethod: true,
      status: true
    },
    orderBy: { createdAt: 'asc' }
  })
  
  // Group by date
  const grouped = new Map<string, {
    totalSales: number
    totalTransactions: number
    cashSales: number
    transferSales: number
    creditSales: number
  }>()
  
  for (const t of transactions) {
    const date = t.createdAt.toISOString().split('T')[0]
    const existing = grouped.get(date) || {
      totalSales: 0,
      totalTransactions: 0,
      cashSales: 0,
      transferSales: 0,
      creditSales: 0
    }
    
    existing.totalSales += t.grandTotal
    existing.totalTransactions += 1
    
    if (t.status === 'credit') {
      existing.creditSales += t.grandTotal
    } else if (t.paymentMethod === 'cash') {
      existing.cashSales += t.grandTotal
    } else {
      existing.transferSales += t.grandTotal
    }
    
    grouped.set(date, existing)
  }
  
  return Array.from(grouped.entries()).map(([date, stats]) => ({
    date,
    ...stats
  }))
}

export async function getArReport(): Promise<{
  transactionId: string
  transactionNo: string
  customerId: string
  customerName: string
  customerCode: string
  grandTotal: number
  paidAmount: number
  remainingAmount: number
  createdAt: Date
}[]> {
  const transactions = await db.transaction.findMany({
    where: {
      status: { in: ['partial', 'credit'] }
    },
    include: {
      customer: true
    },
    orderBy: { createdAt: 'asc' }
  })
  
  return transactions.map(t => ({
    transactionId: t.id,
    transactionNo: t.transactionNo,
    customerId: t.customerId || '',
    customerName: t.customerName || 'Walk-in',
    customerCode: t.customer?.code || '',
    grandTotal: t.grandTotal,
    paidAmount: t.paidAmount,
    remainingAmount: t.remainingAmount,
    createdAt: t.createdAt
  }))
}
