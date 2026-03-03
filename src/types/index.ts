// Cart types
export type DiscountType = 'none' | 'percent' | 'fixed'

export interface CartItem {
  id: string // local id
  item_type: 'product' | 'service'
  product_id?: string
  variant_id?: string // variant id for products with variants
  service_item_id?: string
  sell_unit_id?: string
  qty_input: number
  unit_price_final: number | null // null means auto price
  price_mode: 'auto' | 'manual'
  override_reason?: string
  admin_pin?: string
  
  // Discount fields
  discount_type: DiscountType
  discount_value: number
  
  // Computed/populated fields
  product_name?: string
  variant_name?: string // e.g., "2 inch", "F30"
  variant_sku?: string // e.g., "PKY-2IN"
  service_name?: string
  unit_name?: string
  conversion_to_base?: number
  list_price?: number
  recommended_price?: number
  min_allowed_price?: number
  is_below_guardrail?: boolean
  applied_tier_id?: string
  is_grosir?: boolean
  stock_base?: number
  qty_base?: number
  discount_amount?: number
  subtotal_after_discount?: number
}

export interface CartState {
  items: CartItem[]
  customer_id?: string
  quotation_id?: string
  notes?: string
  idempotency_key: string
}

// Form types
export interface ProductFormData {
  name: string
  category_id: string | null
  base_stock_unit_id: string
  sku: string | null
  barcode: string | null
  cost_per_base: number
  is_active: boolean
  product_units: {
    sell_unit_id: string
    conversion_to_base: number
    list_price_per_sell: number
    min_price_per_sell: number | null
    min_margin_percent: number | null
    is_default: boolean
  }[]
}

export interface QuotationFormData {
  customer_id: string | null
  notes: string | null
  items: {
    item_type: 'product' | 'service'
    product_id?: string
    service_item_id?: string
    sell_unit_id?: string
    qty_input: number
    unit_price: number
  }[]
}

export interface PaymentFormData {
  payment_method: 'cash' | 'transfer'
  payment_state: 'paid' | 'partial' | 'credit'
  paid_amount: number
  cash_received: number | null
  due_date: string | null
  notes: string | null
}

// API response types
export interface TransactionResult {
  success: boolean
  transaction_id: string
  invoice_no: string
  grand_total: number
  remaining_amount: number
  change_amount: number
  payment_state: string
  idempotent?: boolean
}

// Filter types
export interface ReportFilter {
  from: string
  to: string
  payment_method?: 'cash' | 'transfer' | 'all'
  payment_state?: 'paid' | 'partial' | 'credit' | 'all'
  customer_id?: string
}

export interface ARFilter {
  customer_id?: string
  overdue_only?: boolean
}

// Dashboard stats
export interface DashboardStats {
  today_sales: number
  today_transactions: number
  pending_ar: number
  low_stock_count: number
}

// User session
export interface UserSession {
  id: string
  email: string
  full_name: string
  role: 'admin' | 'cashier'
}
