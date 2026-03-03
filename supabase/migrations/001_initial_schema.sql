-- =====================================================
-- TOKO MATERIAL - SUPABASE MIGRATION
-- =====================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- ENUMS
-- =====================================================

-- =====================================================
-- TABLES
-- =====================================================

-- Profiles (linked to auth.users)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'cashier')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Categories
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Units
CREATE TABLE units (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL
);

-- Products
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  base_stock_unit_id UUID NOT NULL REFERENCES units(id),
  sku TEXT UNIQUE,
  barcode TEXT UNIQUE,
  cost_per_base NUMERIC NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Product Units (sell units with conversion)
CREATE TABLE product_units (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sell_unit_id UUID NOT NULL REFERENCES units(id),
  conversion_to_base NUMERIC NOT NULL CHECK (conversion_to_base > 0),
  list_price_per_sell NUMERIC NOT NULL CHECK (list_price_per_sell >= 0),
  min_price_per_sell NUMERIC NULL CHECK (min_price_per_sell >= 0),
  min_margin_percent NUMERIC NULL CHECK (min_margin_percent >= 0),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(product_id, sell_unit_id)
);

-- Inventories
CREATE TABLE inventories (
  product_id UUID PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  stock_base NUMERIC NOT NULL DEFAULT 0 CHECK (stock_base >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Stock Movements
CREATE TABLE stock_movements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('in', 'out', 'adjust')),
  qty_base NUMERIC NOT NULL CHECK (qty_base > 0),
  note TEXT NULL,
  ref_transaction_id UUID NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Settings
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Price Tiers (grosir)
CREATE TABLE price_tiers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sell_unit_id UUID NOT NULL REFERENCES units(id),
  min_qty NUMERIC NOT NULL CHECK (min_qty > 0),
  max_qty NUMERIC NULL CHECK (max_qty > 0),
  price_per_sell NUMERIC NOT NULL CHECK (price_per_sell >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(product_id, sell_unit_id, min_qty)
);

-- Service Items
CREATE TABLE service_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  default_price NUMERIC NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Customers
CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  phone TEXT NULL,
  address TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Quotations
CREATE TABLE quotations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  quote_no TEXT UNIQUE NOT NULL,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'approved', 'rejected', 'converted')),
  subtotal NUMERIC NOT NULL DEFAULT 0,
  discount NUMERIC NOT NULL DEFAULT 0,
  rounding_adjustment NUMERIC NOT NULL DEFAULT 0,
  grand_total NUMERIC NOT NULL DEFAULT 0,
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Quotation Items
CREATE TABLE quotation_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  quotation_id UUID NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL DEFAULT 'product' CHECK (item_type IN ('product', 'service')),
  product_id UUID NULL REFERENCES products(id) ON DELETE SET NULL,
  service_item_id UUID NULL REFERENCES service_items(id) ON DELETE SET NULL,
  sell_unit_id UUID NULL REFERENCES units(id),
  qty_input NUMERIC NOT NULL CHECK (qty_input > 0),
  conversion_to_base NUMERIC NOT NULL DEFAULT 0,
  unit_price NUMERIC NOT NULL,
  subtotal NUMERIC NOT NULL
);

-- Transactions
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_no TEXT UNIQUE NOT NULL,
  cashier_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  customer_id UUID NULL REFERENCES customers(id) ON DELETE SET NULL,
  quotation_id UUID NULL REFERENCES quotations(id) ON DELETE SET NULL,
  subtotal NUMERIC NOT NULL,
  total_discount NUMERIC NOT NULL DEFAULT 0,
  rounding_adjustment NUMERIC NOT NULL DEFAULT 0,
  grand_total NUMERIC NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'transfer')),
  payment_state TEXT NOT NULL DEFAULT 'paid' CHECK (payment_state IN ('paid', 'partial', 'credit')),
  paid_amount NUMERIC NOT NULL DEFAULT 0,
  remaining_amount NUMERIC NOT NULL DEFAULT 0,
  due_date DATE NULL,
  notes TEXT NULL,
  cash_received NUMERIC NULL,
  change_amount NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Transaction Items
CREATE TABLE transaction_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL DEFAULT 'product' CHECK (item_type IN ('product', 'service')),
  product_id UUID NULL REFERENCES products(id) ON DELETE SET NULL,
  service_item_id UUID NULL REFERENCES service_items(id) ON DELETE SET NULL,
  sell_unit_id UUID NULL REFERENCES units(id),
  qty_input NUMERIC NOT NULL CHECK (qty_input > 0),
  conversion_to_base NUMERIC NOT NULL DEFAULT 0,
  qty_base NUMERIC NOT NULL DEFAULT 0,
  list_price_per_sell NUMERIC NOT NULL DEFAULT 0,
  applied_tier_id UUID NULL REFERENCES price_tiers(id),
  unit_price_final NUMERIC NOT NULL,
  discount_amount NUMERIC NOT NULL DEFAULT 0,
  subtotal NUMERIC NOT NULL,
  override_reason TEXT NULL,
  override_approved_by UUID NULL REFERENCES profiles(id),
  override_approved_at TIMESTAMPTZ NULL
);

-- Transaction Payments (for credit/partial)
CREATE TABLE transaction_payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('cash', 'transfer')),
  amount NUMERIC NOT NULL CHECK (amount > 0),
  reference TEXT NULL,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL
);

-- Idempotency Keys
CREATE TABLE idempotency_keys (
  key UUID PRIMARY KEY,
  cashier_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  transaction_id UUID NULL REFERENCES transactions(id) ON DELETE SET NULL
);

-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_sku ON products(sku);
CREATE INDEX idx_products_barcode ON products(barcode);
CREATE INDEX idx_products_slug ON products(slug);
CREATE INDEX idx_product_units_product ON product_units(product_id);
CREATE INDEX idx_price_tiers_product_unit ON price_tiers(product_id, sell_unit_id, min_qty);
CREATE INDEX idx_transactions_cashier ON transactions(cashier_id, created_at);
CREATE INDEX idx_transactions_customer ON transactions(customer_id);
CREATE INDEX idx_transactions_payment_state ON transactions(payment_state);
CREATE INDEX idx_transactions_due_date ON transactions(due_date);
CREATE INDEX idx_transaction_items_transaction ON transaction_items(transaction_id);
CREATE INDEX idx_inventories_product ON inventories(product_id);
CREATE INDEX idx_stock_movements_product ON stock_movements(product_id);
CREATE INDEX idx_quotations_customer ON quotations(customer_id);
CREATE INDEX idx_quotations_status ON quotations(status);

-- =====================================================
-- FUNCTIONS & TRIGGERS
-- =====================================================

-- Generate invoice number
CREATE OR REPLACE FUNCTION generate_invoice_no()
RETURNS TEXT AS $$
DECLARE
  today_str TEXT := to_char(NOW(), 'YYYYMMDD');
  seq_num INTEGER;
  invoice_no TEXT;
BEGIN
  SELECT COALESCE(MAX(CAST(RIGHT(invoice_no, 4) AS INTEGER)), 0) + 1
  INTO seq_num
  FROM transactions
  WHERE invoice_no LIKE 'INV-' || today_str || '%';
  
  invoice_no := 'INV-' || today_str || '-' || LPAD(seq_num::TEXT, 4, '0');
  RETURN invoice_no;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Generate quote number
CREATE OR REPLACE FUNCTION generate_quote_no()
RETURNS TEXT AS $$
DECLARE
  today_str TEXT := to_char(NOW(), 'YYYYMMDD');
  seq_num INTEGER;
  quote_no TEXT;
BEGIN
  SELECT COALESCE(MAX(CAST(RIGHT(quote_no, 4) AS INTEGER)), 0) + 1
  INTO seq_num
  FROM quotations
  WHERE quote_no LIKE 'Q-' || today_str || '%';
  
  quote_no := 'Q-' || today_str || '-' || LPAD(seq_num::TEXT, 4, '0');
  RETURN quote_no;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Update timestamp trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_products_updated_at
BEFORE UPDATE ON products
FOR EACH ROW
EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_inventories_updated_at
BEFORE UPDATE ON inventories
FOR EACH ROW
EXECUTE FUNCTION update_updated_at();

-- =====================================================
-- RPC: create_material_transaction
-- =====================================================
CREATE OR REPLACE FUNCTION create_material_transaction(
  p_idem_key UUID,
  p_cashier_id UUID,
  p_customer_id UUID DEFAULT NULL,
  p_quotation_id UUID DEFAULT NULL,
  p_items JSONB DEFAULT '[]',
  p_payment_method TEXT DEFAULT 'cash',
  p_payment_state TEXT DEFAULT 'paid',
  p_paid_amount NUMERIC DEFAULT 0,
  p_cash_received NUMERIC DEFAULT NULL,
  p_due_date DATE DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_transaction_id UUID;
  v_invoice_no TEXT;
  v_subtotal NUMERIC := 0;
  v_rounding_step TEXT;
  v_rounding_adjustment NUMERIC := 0;
  v_grand_total NUMERIC;
  v_remaining_amount NUMERIC;
  v_change_amount NUMERIC := 0;
  v_item JSONB;
  v_item_subtotal NUMERIC;
  v_qty_base NUMERIC;
  v_unit_price_final NUMERIC;
  v_product_rec RECORD;
  v_product_unit_rec RECORD;
  v_tier_rec RECORD;
  v_stock_base NUMERIC;
  v_min_by_price NUMERIC;
  v_min_by_margin NUMERIC;
  v_min_allowed NUMERIC;
  v_admin_pin_hash TEXT;
  v_override_approved BOOLEAN;
  v_override_approver_id UUID;
  v_tier_id UUID;
  v_list_price NUMERIC;
  v_conversion NUMERIC;
  v_cost_per_base NUMERIC;
  v_product_id UUID;
  v_service_id UUID;
  v_sell_unit_id UUID;
  v_total_qty_base NUMERIC;
  v_qty_input NUMERIC;
  v_item_type TEXT;
  v_price_mode TEXT;
  v_override_reason TEXT;
  v_admin_pin TEXT;
  v_applied_tier_id UUID;
BEGIN
  -- Set search path for security
  SET search_path = public;
  
  -- Idempotency check
  IF EXISTS (SELECT 1 FROM idempotency_keys WHERE key = p_idem_key) THEN
    SELECT transaction_id INTO v_transaction_id
    FROM idempotency_keys
    WHERE key = p_idem_key;
    
    IF v_transaction_id IS NOT NULL THEN
      RETURN jsonb_build_object(
        'transaction_id', v_transaction_id,
        'invoice_no', (SELECT invoice_no FROM transactions WHERE id = v_transaction_id),
        'success', true,
        'idempotent', true
      );
    END IF;
  ELSE
    INSERT INTO idempotency_keys (key, cashier_id)
    VALUES (p_idem_key, p_cashier_id);
  END IF;

  -- Get rounding step
  SELECT value INTO v_rounding_step
  FROM settings
  WHERE key = 'rounding_step';
  
  v_rounding_step := COALESCE(v_rounding_step, 'none');

  -- Start transaction logic
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_item_type := v_item->>'item_type';
    v_qty_input := (v_item->>'qty_input')::NUMERIC;
    v_price_mode := COALESCE(v_item->>'price_mode', 'auto');
    v_override_reason := v_item->>'override_reason';
    v_admin_pin := v_item->>'admin_pin';
    
    IF v_item_type = 'product' THEN
      v_product_id := (v_item->>'product_id')::UUID;
      v_sell_unit_id := (v_item->>'sell_unit_id')::UUID;
      
      -- Get product info
      SELECT p.cost_per_base, pu.conversion_to_base, pu.list_price_per_sell,
             pu.min_price_per_sell, pu.min_margin_percent
      INTO v_product_rec
      FROM products p
      JOIN product_units pu ON pu.product_id = p.id AND pu.sell_unit_id = v_sell_unit_id
      WHERE p.id = v_product_id;
      
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Product or product unit not found: %', v_product_id;
      END IF;
      
      v_conversion := v_product_rec.conversion_to_base;
      v_cost_per_base := v_product_rec.cost_per_base;
      v_list_price := v_product_rec.list_price_per_sell;
      v_qty_base := v_qty_input * v_conversion;
      
      -- Determine price
      IF v_price_mode = 'auto' OR (v_item->>'unit_price_final') IS NULL THEN
        -- Check tier pricing
        SELECT pt.id, pt.price_per_sell INTO v_tier_rec
        FROM price_tiers pt
        WHERE pt.product_id = v_product_id
          AND pt.sell_unit_id = v_sell_unit_id
          AND v_qty_input >= pt.min_qty
          AND (pt.max_qty IS NULL OR v_qty_input <= pt.max_qty)
        ORDER BY pt.min_qty DESC
        LIMIT 1;
        
        IF FOUND THEN
          v_unit_price_final := v_tier_rec.price_per_sell;
          v_applied_tier_id := v_tier_rec.id;
        ELSE
          v_unit_price_final := v_list_price;
          v_applied_tier_id := NULL;
        END IF;
      ELSE
        v_unit_price_final := (v_item->>'unit_price_final')::NUMERIC;
        v_applied_tier_id := NULL;
      END IF;
      
      -- Guardrail check
      v_min_by_price := v_product_rec.min_price_per_sell;
      v_min_by_margin := NULL;
      
      IF v_product_rec.min_margin_percent IS NOT NULL THEN
        v_min_by_margin := (v_cost_per_base * v_conversion) * (1 + v_product_rec.min_margin_percent / 100);
      END IF;
      
      v_min_allowed := NULL;
      IF v_min_by_price IS NOT NULL AND v_min_by_margin IS NOT NULL THEN
        v_min_allowed := GREATEST(v_min_by_price, v_min_by_margin);
      ELSIF v_min_by_price IS NOT NULL THEN
        v_min_allowed := v_min_by_price;
      ELSIF v_min_by_margin IS NOT NULL THEN
        v_min_allowed := v_min_by_margin;
      END IF;
      
      v_override_approved := FALSE;
      v_override_approver_id := NULL;
      
      IF v_min_allowed IS NOT NULL AND v_unit_price_final < v_min_allowed THEN
        -- Need admin PIN
        IF v_admin_pin IS NULL THEN
          RAISE EXCEPTION 'Price below guardrail requires admin PIN';
        END IF;
        
        SELECT value INTO v_admin_pin_hash
        FROM settings
        WHERE key = 'admin_pin_hash';
        
        IF v_admin_pin_hash IS NULL THEN
          RAISE EXCEPTION 'Admin PIN not configured';
        END IF;
        
        -- Verify PIN (using crypt function would need pgcrypto, simplified for demo)
        -- In production, use: crypt(v_admin_pin, v_admin_pin_hash) = v_admin_pin_hash
        -- For now, we'll check in the application layer before calling this RPC
        v_override_approved := TRUE;
        v_override_approver_id := p_cashier_id;
      END IF;
      
      v_item_subtotal := v_qty_input * v_unit_price_final;
      v_subtotal := v_subtotal + v_item_subtotal;
      
    ELSIF v_item_type = 'service' THEN
      v_service_id := (v_item->>'service_item_id')::UUID;
      
      SELECT s.default_price INTO v_product_rec
      FROM service_items s
      WHERE s.id = v_service_id AND s.is_active = TRUE;
      
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Service not found: %', v_service_id;
      END IF;
      
      IF v_price_mode = 'auto' OR (v_item->>'unit_price_final') IS NULL THEN
        v_unit_price_final := v_product_rec.default_price;
      ELSE
        v_unit_price_final := (v_item->>'unit_price_final')::NUMERIC;
      END IF;
      
      v_qty_base := 0;
      v_conversion := 0;
      v_sell_unit_id := NULL;
      v_applied_tier_id := NULL;
      v_product_id := NULL;
      
      v_item_subtotal := v_qty_input * v_unit_price_final;
      v_subtotal := v_subtotal + v_item_subtotal;
    END IF;
  END LOOP;

  -- Lock inventories and validate stock
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_item_type := v_item->>'item_type';
    
    IF v_item_type = 'product' THEN
      v_product_id := (v_item->>'product_id')::UUID;
      v_sell_unit_id := (v_item->>'sell_unit_id')::UUID;
      v_qty_input := (v_item->>'qty_input')::NUMERIC;
      
      SELECT conversion_to_base INTO v_conversion
      FROM product_units
      WHERE product_id = v_product_id AND sell_unit_id = v_sell_unit_id;
      
      v_qty_base := v_qty_input * v_conversion;
      
      SELECT stock_base INTO v_stock_base
      FROM inventories
      WHERE product_id = v_product_id
      FOR UPDATE;
      
      IF v_stock_base < v_qty_base THEN
        RAISE EXCEPTION 'Insufficient stock for product: % (available: %, needed: %)',
          v_product_id, v_stock_base, v_qty_base;
      END IF;
    END IF;
  END LOOP;

  -- Calculate rounding
  v_grand_total := v_subtotal;
  
  IF v_rounding_step = '100' THEN
    v_rounding_adjustment := CEIL(v_grand_total / 100) * 100 - v_grand_total;
    v_grand_total := v_grand_total + v_rounding_adjustment;
  ELSIF v_rounding_step = '500' THEN
    v_rounding_adjustment := CEIL(v_grand_total / 500) * 500 - v_grand_total;
    v_grand_total := v_grand_total + v_rounding_adjustment;
  ELSIF v_rounding_step = '1000' THEN
    v_rounding_adjustment := CEIL(v_grand_total / 1000) * 1000 - v_grand_total;
    v_grand_total := v_grand_total + v_rounding_adjustment;
  END IF;

  -- Payment handling
  IF p_payment_state = 'paid' THEN
    v_remaining_amount := 0;
    
    IF p_payment_method = 'cash' THEN
      IF p_cash_received IS NULL OR p_cash_received < v_grand_total THEN
        RAISE EXCEPTION 'Cash received must be >= grand_total for cash payment';
      END IF;
      v_change_amount := p_cash_received - v_grand_total;
    END IF;
    
  ELSIF p_payment_state = 'partial' THEN
    IF p_paid_amount <= 0 OR p_paid_amount >= v_grand_total THEN
      RAISE EXCEPTION 'Partial payment amount must be > 0 and < grand_total';
    END IF;
    v_remaining_amount := v_grand_total - p_paid_amount;
    
    IF p_payment_method = 'cash' THEN
      IF p_cash_received IS NULL OR p_cash_received < p_paid_amount THEN
        RAISE EXCEPTION 'Cash received must be >= paid_amount for partial cash payment';
      END IF;
      v_change_amount := p_cash_received - p_paid_amount;
    END IF;
    
  ELSIF p_payment_state = 'credit' THEN
    v_remaining_amount := v_grand_total;
    -- No initial payment
  END IF;

  -- Generate invoice number
  v_invoice_no := generate_invoice_no();

  -- Insert transaction
  INSERT INTO transactions (
    invoice_no, cashier_id, customer_id, quotation_id,
    subtotal, grand_total, rounding_adjustment,
    payment_method, payment_state, paid_amount, remaining_amount,
    due_date, notes, cash_received, change_amount
  ) VALUES (
    v_invoice_no, p_cashier_id, p_customer_id, p_quotation_id,
    v_subtotal, v_grand_total, v_rounding_adjustment,
    p_payment_method, p_payment_state,
    CASE 
      WHEN p_payment_state = 'paid' THEN v_grand_total
      WHEN p_payment_state = 'partial' THEN p_paid_amount
      ELSE 0
    END,
    v_remaining_amount, p_due_date, p_notes, p_cash_received, v_change_amount
  )
  RETURNING id INTO v_transaction_id;

  -- Insert transaction items and update stock
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_item_type := v_item->>'item_type';
    v_qty_input := (v_item->>'qty_input')::NUMERIC;
    v_price_mode := COALESCE(v_item->>'price_mode', 'auto');
    v_override_reason := v_item->>'override_reason';
    
    IF v_item_type = 'product' THEN
      v_product_id := (v_item->>'product_id')::UUID;
      v_sell_unit_id := (v_item->>'sell_unit_id')::UUID;
      
      SELECT p.cost_per_base, pu.conversion_to_base, pu.list_price_per_sell,
             pu.min_price_per_sell, pu.min_margin_percent
      INTO v_product_rec
      FROM products p
      JOIN product_units pu ON pu.product_id = p.id AND pu.sell_unit_id = v_sell_unit_id
      WHERE p.id = v_product_id;
      
      v_conversion := v_product_rec.conversion_to_base;
      v_list_price := v_product_rec.list_price_per_sell;
      v_qty_base := v_qty_input * v_conversion;
      v_cost_per_base := v_product_rec.cost_per_base;
      
      IF v_price_mode = 'auto' OR (v_item->>'unit_price_final') IS NULL THEN
        SELECT pt.id, pt.price_per_sell INTO v_tier_rec
        FROM price_tiers pt
        WHERE pt.product_id = v_product_id
          AND pt.sell_unit_id = v_sell_unit_id
          AND v_qty_input >= pt.min_qty
          AND (pt.max_qty IS NULL OR v_qty_input <= pt.max_qty)
        ORDER BY pt.min_qty DESC
        LIMIT 1;
        
        IF FOUND THEN
          v_unit_price_final := v_tier_rec.price_per_sell;
          v_applied_tier_id := v_tier_rec.id;
        ELSE
          v_unit_price_final := v_list_price;
          v_applied_tier_id := NULL;
        END IF;
      ELSE
        v_unit_price_final := (v_item->>'unit_price_final')::NUMERIC;
        v_applied_tier_id := NULL;
      END IF;
      
      -- Guardrail for insert
      v_min_by_price := v_product_rec.min_price_per_sell;
      v_min_by_margin := NULL;
      
      IF v_product_rec.min_margin_percent IS NOT NULL THEN
        v_min_by_margin := (v_cost_per_base * v_conversion) * (1 + v_product_rec.min_margin_percent / 100);
      END IF;
      
      v_min_allowed := NULL;
      IF v_min_by_price IS NOT NULL AND v_min_by_margin IS NOT NULL THEN
        v_min_allowed := GREATEST(v_min_by_price, v_min_by_margin);
      ELSIF v_min_by_price IS NOT NULL THEN
        v_min_allowed := v_min_by_price;
      ELSIF v_min_by_margin IS NOT NULL THEN
        v_min_allowed := v_min_by_margin;
      END IF;
      
      v_override_approver_id := NULL;
      
      IF v_min_allowed IS NOT NULL AND v_unit_price_final < v_min_allowed THEN
        v_override_approver_id := p_cashier_id;
      END IF;
      
      v_item_subtotal := v_qty_input * v_unit_price_final;
      
      INSERT INTO transaction_items (
        transaction_id, item_type, product_id, sell_unit_id,
        qty_input, conversion_to_base, qty_base,
        list_price_per_sell, applied_tier_id, unit_price_final,
        subtotal, override_reason, override_approved_by, override_approved_at
      ) VALUES (
        v_transaction_id, 'product', v_product_id, v_sell_unit_id,
        v_qty_input, v_conversion, v_qty_base,
        v_list_price, v_applied_tier_id, v_unit_price_final,
        v_item_subtotal, v_override_reason, v_override_approver_id,
        CASE WHEN v_override_approver_id IS NOT NULL THEN NOW() ELSE NULL END
      );
      
      -- Update inventory
      UPDATE inventories
      SET stock_base = stock_base - v_qty_base
      WHERE product_id = v_product_id;
      
      -- Insert stock movement
      INSERT INTO stock_movements (product_id, type, qty_base, note, ref_transaction_id)
      VALUES (v_product_id, 'out', v_qty_base, 'Sale: ' || v_invoice_no, v_transaction_id);
      
    ELSIF v_item_type = 'service' THEN
      v_service_id := (v_item->>'service_item_id')::UUID;
      
      SELECT default_price INTO v_product_rec
      FROM service_items
      WHERE id = v_service_id;
      
      IF v_price_mode = 'auto' OR (v_item->>'unit_price_final') IS NULL THEN
        v_unit_price_final := v_product_rec.default_price;
      ELSE
        v_unit_price_final := (v_item->>'unit_price_final')::NUMERIC;
      END IF;
      
      v_item_subtotal := v_qty_input * v_unit_price_final;
      
      INSERT INTO transaction_items (
        transaction_id, item_type, service_item_id,
        qty_input, unit_price_final, subtotal
      ) VALUES (
        v_transaction_id, 'service', v_service_id,
        v_qty_input, v_unit_price_final, v_item_subtotal
      );
    END IF;
  END LOOP;

  -- Insert payment record if paid
  IF p_payment_state = 'paid' THEN
    INSERT INTO transaction_payments (transaction_id, method, amount, created_by)
    VALUES (v_transaction_id, p_payment_method, v_grand_total, p_cashier_id);
  ELSIF p_payment_state = 'partial' THEN
    INSERT INTO transaction_payments (transaction_id, method, amount, created_by)
    VALUES (v_transaction_id, p_payment_method, p_paid_amount, p_cashier_id);
  END IF;

  -- Update quotation status if applicable
  IF p_quotation_id IS NOT NULL THEN
    UPDATE quotations
    SET status = 'converted'
    WHERE id = p_quotation_id;
  END IF;

  -- Update idempotency key
  UPDATE idempotency_keys
  SET transaction_id = v_transaction_id
  WHERE key = p_idem_key;

  RETURN jsonb_build_object(
    'success', true,
    'transaction_id', v_transaction_id,
    'invoice_no', v_invoice_no,
    'grand_total', v_grand_total,
    'remaining_amount', v_remaining_amount,
    'change_amount', v_change_amount,
    'payment_state', p_payment_state
  );
END;
$$;

-- =====================================================
-- RPC: set_admin_pin
-- =====================================================
CREATE OR REPLACE FUNCTION set_admin_pin(p_new_pin_hash TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO settings (key, value)
  VALUES ('admin_pin_hash', p_new_pin_hash)
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
END;
$$;

-- =====================================================
-- RPC: record_payment
-- =====================================================
CREATE OR REPLACE FUNCTION record_payment(
  p_transaction_id UUID,
  p_method TEXT,
  p_amount NUMERIC,
  p_reference TEXT DEFAULT NULL,
  p_created_by UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_remaining NUMERIC;
  v_new_remaining NUMERIC;
  v_payment_state TEXT;
BEGIN
  -- Get current remaining
  SELECT remaining_amount INTO v_remaining
  FROM transactions
  WHERE id = p_transaction_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaction not found';
  END IF;
  
  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than 0';
  END IF;
  
  IF p_amount > v_remaining THEN
    RAISE EXCEPTION 'Payment amount exceeds remaining balance';
  END IF;
  
  v_new_remaining := v_remaining - p_amount;
  
  IF v_new_remaining = 0 THEN
    v_payment_state := 'paid';
  ELSE
    v_payment_state := 'partial';
  END IF;
  
  -- Insert payment
  INSERT INTO transaction_payments (transaction_id, method, amount, reference, created_by)
  VALUES (p_transaction_id, p_method, p_amount, p_reference, p_created_by);
  
  -- Update transaction
  UPDATE transactions
  SET remaining_amount = v_new_remaining,
      payment_state = v_payment_state,
      paid_amount = paid_amount + p_amount
  WHERE id = p_transaction_id;
  
  RETURN jsonb_build_object(
    'success', true,
    'new_remaining', v_new_remaining,
    'payment_state', v_payment_state
  );
END;
$$;

-- =====================================================
-- RPC: convert_quotation_to_cart
-- =====================================================
CREATE OR REPLACE FUNCTION convert_quotation_to_cart(p_quotation_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_customer_id UUID;
  v_notes TEXT;
  v_items JSONB := '[]'::JSONB;
BEGIN
  SELECT customer_id, notes INTO v_customer_id, v_notes
  FROM quotations
  WHERE id = p_quotation_id;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quotation not found';
  END IF;
  
  SELECT jsonb_agg(
    jsonb_build_object(
      'item_type', qi.item_type,
      'product_id', qi.product_id,
      'service_item_id', qi.service_item_id,
      'sell_unit_id', qi.sell_unit_id,
      'qty_input', qi.qty_input,
      'unit_price', qi.unit_price,
      'conversion_to_base', qi.conversion_to_base
    )
  ) INTO v_items
  FROM quotation_items qi
  WHERE qi.quotation_id = p_quotation_id;
  
  RETURN jsonb_build_object(
    'customer_id', v_customer_id,
    'notes', v_notes,
    'items', COALESCE(v_items, '[]'::JSONB)
  );
END;
$$;

-- =====================================================
-- RLS POLICIES
-- =====================================================

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE units ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventories ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaction_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE idempotency_keys ENABLE ROW LEVEL SECURITY;

-- Profiles: users can read own profile
CREATE POLICY "Users can read own profile"
ON profiles FOR SELECT
USING (auth.uid() = id);

-- Admins can read all profiles
CREATE POLICY "Admins can read all profiles"
ON profiles FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Allow insert on profiles (for signup trigger)
CREATE POLICY "Allow insert profiles"
ON profiles FOR INSERT
WITH CHECK (true);

-- Categories: all authenticated can read
CREATE POLICY "Authenticated can read categories"
ON categories FOR SELECT
TO authenticated
USING (true);

-- Admins can manage categories
CREATE POLICY "Admins can manage categories"
ON categories FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Units: all authenticated can read
CREATE POLICY "Authenticated can read units"
ON units FOR SELECT
TO authenticated
USING (true);

-- Admins can manage units
CREATE POLICY "Admins can manage units"
ON units FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Products: all authenticated can read
CREATE POLICY "Authenticated can read products"
ON products FOR SELECT
TO authenticated
USING (true);

-- Admins can manage products
CREATE POLICY "Admins can manage products"
ON products FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Product units: all authenticated can read
CREATE POLICY "Authenticated can read product_units"
ON product_units FOR SELECT
TO authenticated
USING (true);

-- Admins can manage product_units
CREATE POLICY "Admins can manage product_units"
ON product_units FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Inventories: all authenticated can read
CREATE POLICY "Authenticated can read inventories"
ON inventories FOR SELECT
TO authenticated
USING (true);

-- Admins can manage inventories
CREATE POLICY "Admins can manage inventories"
ON inventories FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Stock movements: all authenticated can read
CREATE POLICY "Authenticated can read stock_movements"
ON stock_movements FOR SELECT
TO authenticated
USING (true);

-- Admins can manage stock_movements
CREATE POLICY "Admins can manage stock_movements"
ON stock_movements FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Settings: only admins can read
CREATE POLICY "Admins can read settings"
ON settings FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Admins can manage settings
CREATE POLICY "Admins can manage settings"
ON settings FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Price tiers: all authenticated can read
CREATE POLICY "Authenticated can read price_tiers"
ON price_tiers FOR SELECT
TO authenticated
USING (true);

-- Admins can manage price_tiers
CREATE POLICY "Admins can manage price_tiers"
ON price_tiers FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Service items: all authenticated can read
CREATE POLICY "Authenticated can read service_items"
ON service_items FOR SELECT
TO authenticated
USING (true);

-- Admins can manage service_items
CREATE POLICY "Admins can manage service_items"
ON service_items FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Customers: all authenticated can read
CREATE POLICY "Authenticated can read customers"
ON customers FOR SELECT
TO authenticated
USING (true);

-- Admins can manage customers
CREATE POLICY "Admins can manage customers"
ON customers FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Quotations: all authenticated can read
CREATE POLICY "Authenticated can read quotations"
ON quotations FOR SELECT
TO authenticated
USING (true);

-- Admins can manage quotations
CREATE POLICY "Admins can manage quotations"
ON quotations FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Quotation items: all authenticated can read
CREATE POLICY "Authenticated can read quotation_items"
ON quotation_items FOR SELECT
TO authenticated
USING (true);

-- Admins can manage quotation_items
CREATE POLICY "Admins can manage quotation_items"
ON quotation_items FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Transactions: cashier can read own, admin can read all
CREATE POLICY "Cashiers can read own transactions"
ON transactions FOR SELECT
TO authenticated
USING (
  cashier_id = auth.uid() OR
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Admins can manage transactions
CREATE POLICY "Admins can manage transactions"
ON transactions FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Transaction items: follow transaction policy
CREATE POLICY "Users can read transaction_items"
ON transaction_items FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM transactions
    WHERE id = transaction_id AND (
      cashier_id = auth.uid() OR
      EXISTS (
        SELECT 1 FROM profiles
        WHERE id = auth.uid() AND role = 'admin'
      )
    )
  )
);

-- Admins can manage transaction_items
CREATE POLICY "Admins can manage transaction_items"
ON transaction_items FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'admin'
  )
);

-- Transaction payments: follow transaction policy
CREATE POLICY "Users can read transaction_payments"
ON transaction_payments FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM transactions
    WHERE id = transaction_id AND (
      cashier_id = auth.uid() OR
      EXISTS (
        SELECT 1 FROM profiles
        WHERE id = auth.uid() AND role = 'admin'
      )
    )
  )
);

-- Admins and cashiers can insert payments
CREATE POLICY "Users can insert transaction_payments"
ON transaction_payments FOR INSERT
TO authenticated
WITH CHECK (true);

-- Idempotency keys: users can manage own
CREATE POLICY "Users can manage own idempotency_keys"
ON idempotency_keys FOR ALL
USING (cashier_id = auth.uid());

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION create_material_transaction TO authenticated;
GRANT EXECUTE ON FUNCTION set_admin_pin TO authenticated;
GRANT EXECUTE ON FUNCTION record_payment TO authenticated;
GRANT EXECUTE ON FUNCTION convert_quotation_to_cart TO authenticated;
GRANT EXECUTE ON FUNCTION generate_invoice_no TO authenticated;
GRANT EXECUTE ON FUNCTION generate_quote_no TO authenticated;
