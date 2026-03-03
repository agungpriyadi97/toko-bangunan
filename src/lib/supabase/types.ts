export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          full_name: string
          role: 'admin' | 'cashier'
          created_at: string
        }
        Insert: {
          id: string
          full_name: string
          role: 'admin' | 'cashier'
          created_at?: string
        }
        Update: {
          id?: string
          full_name?: string
          role?: 'admin' | 'cashier'
          created_at?: string
        }
      }
      categories: {
        Row: {
          id: string
          name: string
          slug: string
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          created_at?: string
        }
      }
      units: {
        Row: {
          id: string
          code: string
          name: string | null
        }
        Insert: {
          id?: string
          code: string
          name?: string | null
        }
        Update: {
          id?: string
          code?: string
          name?: string | null
        }
      }
      products: {
        Row: {
          id: string
          name: string
          slug: string
          category_id: string | null
          base_stock_unit_id: string
          sku: string | null
          barcode: string | null
          cost_per_base: number
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          category_id?: string | null
          base_stock_unit_id: string
          sku?: string | null
          barcode?: string | null
          cost_per_base?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          category_id?: string | null
          base_stock_unit_id?: string
          sku?: string | null
          barcode?: string | null
          cost_per_base?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      product_variants: {
        Row: {
          id: string
          product_id: string
          variant_name: string
          sku: string | null
          barcode: string | null
          is_active: boolean
          created_at: string
        }
        Insert: {
          id?: string
          product_id: string
          variant_name: string
          sku?: string | null
          barcode?: string | null
          is_active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          product_id?: string
          variant_name?: string
          sku?: string | null
          barcode?: string | null
          is_active?: boolean
          created_at?: string
        }
      }
      product_units: {
        Row: {
          id: string
          product_id: string
          sell_unit_id: string
          variant_id: string | null
          conversion_to_base: number
          list_price_per_sell: number
          min_price_per_sell: number | null
          min_margin_percent: number | null
          is_default: boolean
          created_at: string
        }
        Insert: {
          id?: string
          product_id: string
          sell_unit_id: string
          variant_id?: string | null
          conversion_to_base: number
          list_price_per_sell: number
          min_price_per_sell?: number | null
          min_margin_percent?: number | null
          is_default?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          product_id?: string
          sell_unit_id?: string
          variant_id?: string | null
          conversion_to_base?: number
          list_price_per_sell?: number
          min_price_per_sell?: number | null
          min_margin_percent?: number | null
          is_default?: boolean
          created_at?: string
        }
      }
      inventories: {
        Row: {
          product_id: string
          variant_id: string | null
          stock_base: number
          updated_at: string
        }
        Insert: {
          product_id: string
          variant_id?: string | null
          stock_base?: number
          updated_at?: string
        }
        Update: {
          product_id?: string
          variant_id?: string | null
          stock_base?: number
          updated_at?: string
        }
      }
      stock_movements: {
        Row: {
          id: string
          product_id: string
          variant_id: string | null
          type: 'in' | 'out' | 'adjust'
          qty_base: number
          note: string | null
          ref_transaction_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          product_id: string
          variant_id?: string | null
          type: 'in' | 'out' | 'adjust'
          qty_base: number
          note?: string | null
          ref_transaction_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          product_id?: string
          variant_id?: string | null
          type?: 'in' | 'out' | 'adjust'
          qty_base?: number
          note?: string | null
          ref_transaction_id?: string | null
          created_at?: string
        }
      }
      settings: {
        Row: {
          key: string
          value: string
        }
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
      }
      price_tiers: {
        Row: {
          id: string
          product_id: string
          sell_unit_id: string
          variant_id: string | null
          min_qty: number
          max_qty: number | null
          price_per_sell: number
          created_at: string
        }
        Insert: {
          id?: string
          product_id: string
          sell_unit_id: string
          variant_id?: string | null
          min_qty: number
          max_qty?: number | null
          price_per_sell: number
          created_at?: string
        }
        Update: {
          id?: string
          product_id?: string
          sell_unit_id?: string
          variant_id?: string | null
          min_qty?: number
          max_qty?: number | null
          price_per_sell?: number
          created_at?: string
        }
      }
      service_items: {
        Row: {
          id: string
          name: string
          default_price: number
          is_active: boolean
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          default_price?: number
          is_active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          default_price?: number
          is_active?: boolean
          created_at?: string
        }
      }
      customers: {
        Row: {
          id: string
          name: string
          phone: string | null
          address: string | null
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          phone?: string | null
          address?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          phone?: string | null
          address?: string | null
          created_at?: string
        }
      }
      quotations: {
        Row: {
          id: string
          quote_no: string
          customer_id: string | null
          created_by: string | null
          status: 'draft' | 'sent' | 'approved' | 'rejected' | 'converted'
          subtotal: number
          discount: number
          rounding_adjustment: number
          grand_total: number
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          quote_no: string
          customer_id?: string | null
          created_by?: string | null
          status?: 'draft' | 'sent' | 'approved' | 'rejected' | 'converted'
          subtotal?: number
          discount?: number
          rounding_adjustment?: number
          grand_total?: number
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          quote_no?: string
          customer_id?: string | null
          created_by?: string | null
          status?: 'draft' | 'sent' | 'approved' | 'rejected' | 'converted'
          subtotal?: number
          discount?: number
          rounding_adjustment?: number
          grand_total?: number
          notes?: string | null
          created_at?: string
        }
      }
      quotation_items: {
        Row: {
          id: string
          quotation_id: string
          item_type: 'product' | 'service'
          product_id: string | null
          service_item_id: string | null
          sell_unit_id: string | null
          variant_id: string | null
          qty_input: number
          conversion_to_base: number
          unit_price: number
          subtotal: number
        }
        Insert: {
          id?: string
          quotation_id: string
          item_type?: 'product' | 'service'
          product_id?: string | null
          service_item_id?: string | null
          sell_unit_id?: string | null
          variant_id?: string | null
          qty_input: number
          conversion_to_base?: number
          unit_price: number
          subtotal: number
        }
        Update: {
          id?: string
          quotation_id?: string
          item_type?: 'product' | 'service'
          product_id?: string | null
          service_item_id?: string | null
          sell_unit_id?: string | null
          variant_id?: string | null
          qty_input?: number
          conversion_to_base?: number
          unit_price?: number
          subtotal?: number
        }
      }
      transactions: {
        Row: {
          id: string
          invoice_no: string
          cashier_id: string
          customer_id: string | null
          quotation_id: string | null
          subtotal: number
          total_discount: number
          rounding_adjustment: number
          grand_total: number
          payment_method: 'cash' | 'transfer'
          payment_state: 'paid' | 'partial' | 'credit'
          paid_amount: number
          remaining_amount: number
          due_date: string | null
          notes: string | null
          cash_received: number | null
          change_amount: number
          transfer_reference: string | null
          transfer_proof_url: string | null
          created_at: string
        }
        Insert: {
          id?: string
          invoice_no: string
          cashier_id: string
          customer_id?: string | null
          quotation_id?: string | null
          subtotal: number
          total_discount?: number
          rounding_adjustment?: number
          grand_total: number
          payment_method: 'cash' | 'transfer'
          payment_state?: 'paid' | 'partial' | 'credit'
          paid_amount?: number
          remaining_amount?: number
          due_date?: string | null
          notes?: string | null
          cash_received?: number | null
          change_amount?: number
          transfer_reference?: string | null
          transfer_proof_url?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          invoice_no?: string
          cashier_id?: string
          customer_id?: string | null
          quotation_id?: string | null
          subtotal?: number
          total_discount?: number
          rounding_adjustment?: number
          grand_total?: number
          payment_method?: 'cash' | 'transfer'
          payment_state?: 'paid' | 'partial' | 'credit'
          paid_amount?: number
          remaining_amount?: number
          due_date?: string | null
          notes?: string | null
          cash_received?: number | null
          change_amount?: number
          transfer_reference?: string | null
          transfer_proof_url?: string | null
          created_at?: string
        }
      }
      transaction_items: {
        Row: {
          id: string
          transaction_id: string
          item_type: 'product' | 'service'
          product_id: string | null
          service_item_id: string | null
          sell_unit_id: string | null
          variant_id: string | null
          qty_input: number
          conversion_to_base: number
          qty_base: number
          list_price_per_sell: number
          applied_tier_id: string | null
          unit_price_final: number
          discount_type: string
          discount_value: number
          discount_amount: number
          subtotal: number
          override_reason: string | null
          override_approved_by: string | null
          override_approved_at: string | null
        }
        Insert: {
          id?: string
          transaction_id: string
          item_type?: 'product' | 'service'
          product_id?: string | null
          service_item_id?: string | null
          sell_unit_id?: string | null
          variant_id?: string | null
          qty_input: number
          conversion_to_base?: number
          qty_base?: number
          list_price_per_sell?: number
          applied_tier_id?: string | null
          unit_price_final: number
          discount_type?: string
          discount_value?: number
          discount_amount?: number
          subtotal: number
          override_reason?: string | null
          override_approved_by?: string | null
          override_approved_at?: string | null
        }
        Update: {
          id?: string
          transaction_id?: string
          item_type?: 'product' | 'service'
          product_id?: string | null
          service_item_id?: string | null
          sell_unit_id?: string | null
          variant_id?: string | null
          qty_input?: number
          conversion_to_base?: number
          qty_base?: number
          list_price_per_sell?: number
          applied_tier_id?: string | null
          unit_price_final?: number
          discount_type?: string
          discount_value?: number
          discount_amount?: number
          subtotal?: number
          override_reason?: string | null
          override_approved_by?: string | null
          override_approved_at?: string | null
        }
      }
      transaction_payments: {
        Row: {
          id: string
          transaction_id: string
          method: 'cash' | 'transfer'
          amount: number
          reference: string | null
          paid_at: string
          created_by: string | null
        }
        Insert: {
          id?: string
          transaction_id: string
          method: 'cash' | 'transfer'
          amount: number
          reference?: string | null
          paid_at?: string
          created_by?: string | null
        }
        Update: {
          id?: string
          transaction_id?: string
          method?: 'cash' | 'transfer'
          amount?: number
          reference?: string | null
          paid_at?: string
          created_by?: string | null
        }
      }
      idempotency_keys: {
        Row: {
          key: string
          cashier_id: string
          created_at: string
          transaction_id: string | null
        }
        Insert: {
          key: string
          cashier_id: string
          created_at?: string
          transaction_id?: string | null
        }
        Update: {
          key?: string
          cashier_id?: string
          created_at?: string
          transaction_id?: string | null
        }
      }
    }
    Functions: {
      create_material_transaction: {
        Args: {
          p_idem_key: string
          p_cashier_id: string
          p_customer_id?: string | null
          p_quotation_id?: string | null
          p_items: Json
          p_payment_method?: string
          p_payment_state?: string
          p_paid_amount?: number
          p_cash_received?: number | null
          p_due_date?: string | null
          p_notes?: string | null
        }
        Returns: Json
      }
      set_admin_pin: {
        Args: {
          p_new_pin_hash: string
        }
        Returns: void
      }
      record_payment: {
        Args: {
          p_transaction_id: string
          p_method: string
          p_amount: number
          p_reference?: string | null
          p_created_by?: string | null
        }
        Returns: Json
      }
      convert_quotation_to_cart: {
        Args: {
          p_quotation_id: string
        }
        Returns: Json
      }
      generate_invoice_no: {
        Args: Record<string, never>
        Returns: string
      }
      generate_quote_no: {
        Args: Record<string, never>
        Returns: string
      }
    }
  }
}

// Convenience types
export type Profile = Database['public']['Tables']['profiles']['Row']
export type Category = Database['public']['Tables']['categories']['Row']
export type Unit = Database['public']['Tables']['units']['Row']
export type Product = Database['public']['Tables']['products']['Row']
export type ProductVariant = Database['public']['Tables']['product_variants']['Row']
export type ProductUnit = Database['public']['Tables']['product_units']['Row']
export type Inventory = Database['public']['Tables']['inventories']['Row']
export type StockMovement = Database['public']['Tables']['stock_movements']['Row']
export type Setting = Database['public']['Tables']['settings']['Row']
export type PriceTier = Database['public']['Tables']['price_tiers']['Row']
export type ServiceItem = Database['public']['Tables']['service_items']['Row']
export type Customer = Database['public']['Tables']['customers']['Row']
export type Quotation = Database['public']['Tables']['quotations']['Row']
export type QuotationItem = Database['public']['Tables']['quotation_items']['Row']
export type Transaction = Database['public']['Tables']['transactions']['Row']
export type TransactionItem = Database['public']['Tables']['transaction_items']['Row']
export type TransactionPayment = Database['public']['Tables']['transaction_payments']['Row']

// Extended types with joins
export interface ProductWithDetails extends Product {
  category?: Category
  base_stock_unit: Unit
  variants?: ProductVariant[]
  product_units: (ProductUnit & { sell_unit: Unit, variant?: ProductVariant })[]
  inventory?: Inventory
  price_tiers?: (PriceTier & { sell_unit: Unit, variant?: ProductVariant })[]
}

export interface TransactionWithDetails extends Transaction {
  customer?: Customer
  cashier: Profile
  items: (TransactionItem & {
    product?: Product
    service_item?: ServiceItem
    sell_unit?: Unit
    variant?: ProductVariant
  })[]
  payments: TransactionPayment[]
}
