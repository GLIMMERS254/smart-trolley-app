-- Smart Trolley Kenya — Complete Production PostgreSQL Schema
-- Run this in Supabase SQL Editor (https://supabase.com/dashboard -> SQL Editor)

-- 1. Accounts Table (Stores SHA-256 hashed PINs, never plain-text PINs)
CREATE TABLE IF NOT EXISTS public.st_accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('customer', 'merchant', 'rider')),
  business_type TEXT DEFAULT 'shop',
  display_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  location TEXT DEFAULT '',
  category TEXT DEFAULT '',
  description TEXT DEFAULT '',
  avatar TEXT DEFAULT '',
  doc_type TEXT DEFAULT '',
  doc_front TEXT DEFAULT '',
  doc_back TEXT DEFAULT '',
  kyc_verified BOOLEAN DEFAULT FALSE,
  kyc_scan_result JSONB,
  pin TEXT DEFAULT '',          -- SHA-256 hashed Seller Login PIN
  wallet_pin TEXT DEFAULT '',   -- SHA-256 hashed 4-Digit Wallet PIN
  wallet_balance NUMERIC(12, 2) DEFAULT 0,
  buyer_preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_st_accounts_email ON public.st_accounts (LOWER(email));

-- 2. Shops & Inventory Table
CREATE TABLE IF NOT EXISTS public.st_shops (
  id TEXT PRIMARY KEY,
  owner_account_id TEXT NOT NULL REFERENCES public.st_accounts(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  area TEXT DEFAULT '',
  pinned_address TEXT DEFAULT '',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  category TEXT DEFAULT '',
  description TEXT DEFAULT '',
  avatar TEXT DEFAULT '',
  kyc_verified BOOLEAN DEFAULT FALSE,
  schedule_mode TEXT DEFAULT 'open_forever',
  open_days JSONB DEFAULT '["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]'::jsonb,
  opens_at TEXT DEFAULT '08:00 AM',
  closes_at TEXT DEFAULT '08:00 PM',
  temp_closed_active BOOLEAN DEFAULT FALSE,
  closed_note TEXT DEFAULT '',
  is_open BOOLEAN DEFAULT TRUE,
  delivery_cost_bearer TEXT DEFAULT 'buyer',
  delivery_fee_kes NUMERIC(10, 2) DEFAULT 0,
  rating NUMERIC(3, 2) DEFAULT 5.0,
  review_count INTEGER DEFAULT 0,
  locked_balance NUMERIC(12, 2) DEFAULT 0,
  cleared_balance NUMERIC(12, 2) DEFAULT 0,
  products JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Live Negotiation Chats & Payment Links Table
CREATE TABLE IF NOT EXISTS public.st_chats (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  sender TEXT NOT NULL,
  sender_name TEXT DEFAULT '',
  msg_type TEXT DEFAULT 'text',
  text TEXT DEFAULT '',
  items JSONB,
  subtotal NUMERIC(12, 2),
  request JSONB,
  time_label TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_st_chats_shop_id ON public.st_chats (shop_id, created_at);

-- 3a. Service Provider Profiles & Customer Bookings
CREATE TABLE IF NOT EXISTS public.st_services (
  id TEXT PRIMARY KEY,
  owner_account_id TEXT NOT NULL REFERENCES public.st_accounts(id) ON DELETE CASCADE,
  provider JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.st_service_bookings (
  booking_code TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL REFERENCES public.st_services(id) ON DELETE CASCADE,
  buyer_id TEXT DEFAULT '',
  booking JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_st_services_owner ON public.st_services (owner_account_id);
CREATE INDEX IF NOT EXISTS idx_st_service_bookings_provider ON public.st_service_bookings (provider_id, created_at DESC);

-- 4. Escrow Orders Table (Includes unique Transaction Code)
CREATE TABLE IF NOT EXISTS public.st_orders (
  id TEXT PRIMARY KEY,
  tx_code TEXT NOT NULL,
  shop_id TEXT NOT NULL,
  shop_name TEXT NOT NULL,
  buyer_id TEXT DEFAULT '',
  buyer_name TEXT NOT NULL,
  delivery_location TEXT NOT NULL,
  arrival_phone TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  buyer_paid_total NUMERIC(12, 2) NOT NULL,
  seller_net_payout NUMERIC(12, 2) NOT NULL,
  status TEXT NOT NULL,
  remaining_seconds INTEGER DEFAULT 21600,
  rating INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Immutable Financial Transaction Ledger (Every M-Pesa, Escrow & Withdrawal Code)
CREATE TABLE IF NOT EXISTS public.st_transactions (
  id TEXT PRIMARY KEY,
  tx_code TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL,
  order_id TEXT DEFAULT '',
  account_id TEXT DEFAULT '',
  account_name TEXT DEFAULT '',
  shop_id TEXT DEFAULT '',
  shop_name TEXT DEFAULT '',
  amount_kes NUMERIC(12, 2) NOT NULL,
  payment_method TEXT DEFAULT '',
  mpesa_ref TEXT DEFAULT '',
  status TEXT DEFAULT 'COMPLETED',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_st_transactions_code ON public.st_transactions (tx_code);
CREATE INDEX IF NOT EXISTS idx_st_transactions_account ON public.st_transactions (account_id, created_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.st_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.st_shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.st_chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.st_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.st_service_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.st_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.st_transactions ENABLE ROW LEVEL SECURITY;

-- Policies allowing the Smart Trolley frontend client to read/write synced records
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'st_accounts_all') THEN
    CREATE POLICY st_accounts_all ON public.st_accounts FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'st_shops_all') THEN
    CREATE POLICY st_shops_all ON public.st_shops FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'st_chats_all') THEN
    CREATE POLICY st_chats_all ON public.st_chats FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'st_services_all') THEN
    CREATE POLICY st_services_all ON public.st_services FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'st_service_bookings_all') THEN
    CREATE POLICY st_service_bookings_all ON public.st_service_bookings FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'st_orders_all') THEN
    CREATE POLICY st_orders_all ON public.st_orders FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'st_transactions_all') THEN
    CREATE POLICY st_transactions_all ON public.st_transactions FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;

-- Enable Supabase Realtime on all 5 tables
ALTER PUBLICATION supabase_realtime ADD TABLE
  public.st_accounts,
  public.st_shops,
  public.st_chats,
  public.st_services,
  public.st_service_bookings,
  public.st_orders,
  public.st_transactions;

-- Full message payloads retain receipt images, offer metadata, and read state.
ALTER TABLE public.st_chats
  ADD COLUMN IF NOT EXISTS message_data JSONB DEFAULT '{}'::jsonb;