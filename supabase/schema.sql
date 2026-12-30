-- Smart Trolley Kenya initial database setup.
-- Public shop listings and verified account/shop-owner sync are enabled.
-- Other cloud tables remain RLS-locked until their owner-scoped policies exist.
-- Run once in Supabase SQL Editor.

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

CREATE OR REPLACE FUNCTION public.is_shop_owner_for_authenticated_email(p_owner_account_id TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users AS auth_user
    JOIN public.st_accounts AS account
      ON LOWER(account.email) = LOWER(auth_user.email)
    WHERE auth_user.id = auth.uid()
      AND auth_user.email_confirmed_at IS NOT NULL
      AND account.id = p_owner_account_id
      AND account.role = 'merchant'
  );
$$;

REVOKE ALL ON FUNCTION public.is_shop_owner_for_authenticated_email(TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_shop_owner_for_authenticated_email(TEXT)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.is_authenticated_account(p_account_id TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users AS auth_user
    JOIN public.st_accounts AS account
      ON LOWER(account.email) = LOWER(auth_user.email)
    WHERE auth_user.id = auth.uid()
      AND auth_user.email_confirmed_at IS NOT NULL
      AND account.id = p_account_id
  );
$$;

REVOKE ALL ON FUNCTION public.is_authenticated_account(TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_authenticated_account(TEXT)
  TO authenticated;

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

CREATE TABLE IF NOT EXISTS public.st_chat_control (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  reset_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  order_data JSONB NOT NULL DEFAULT '{}'::jsonb,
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

-- 6. Server-verified M-Pesa wallet top-ups
CREATE TABLE IF NOT EXISTS public.st_wallet_topups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id TEXT NOT NULL REFERENCES public.st_accounts(id) ON DELETE CASCADE,
  amount_kes NUMERIC(12, 2) NOT NULL CHECK (amount_kes >= 10),
  phone TEXT NOT NULL,
  checkout_request_id TEXT UNIQUE,
  merchant_request_id TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'REQUESTING'
    CHECK (status IN ('REQUESTING', 'PENDING', 'FAILED', 'COMPLETED')),
  mpesa_receipt TEXT UNIQUE,
  result_code TEXT DEFAULT '',
  result_desc TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_st_wallet_topups_account_recent
  ON public.st_wallet_topups (account_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.credit_wallet_topup(
  p_checkout_request_id TEXT,
  p_mpesa_receipt TEXT,
  p_amount NUMERIC,
  p_phone TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  topup public.st_wallet_topups%ROWTYPE;
  resulting_balance NUMERIC(12, 2);
  buyer_name TEXT;
BEGIN
  SELECT * INTO topup
  FROM public.st_wallet_topups
  WHERE checkout_request_id = p_checkout_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'Top-up request not found');
  END IF;

  IF topup.status = 'COMPLETED' THEN
    RETURN jsonb_build_object(
      'ok', topup.mpesa_receipt = p_mpesa_receipt,
      'error', CASE WHEN topup.mpesa_receipt = p_mpesa_receipt
        THEN NULL ELSE 'Top-up was completed with another receipt' END
    );
  END IF;

  IF topup.status <> 'PENDING'
    OR topup.amount_kes <> p_amount
    OR topup.phone <> p_phone
    OR COALESCE(p_mpesa_receipt, '') = ''
  THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'Top-up details do not match');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.st_wallet_topups
    WHERE mpesa_receipt = p_mpesa_receipt AND id <> topup.id
  ) OR EXISTS (
    SELECT 1 FROM public.st_transactions
    WHERE mpesa_ref = p_mpesa_receipt AND type = 'WALLET_TOPUP'
  ) THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'M-Pesa receipt was already used');
  END IF;

  UPDATE public.st_accounts
  SET wallet_balance = COALESCE(wallet_balance, 0) + topup.amount_kes,
      updated_at = NOW()
  WHERE id = topup.account_id AND role = 'customer'
  RETURNING wallet_balance, display_name INTO resulting_balance, buyer_name;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'error', 'Buyer account was not found');
  END IF;

  UPDATE public.st_wallet_topups
  SET status = 'COMPLETED',
      mpesa_receipt = p_mpesa_receipt,
      result_code = '0',
      result_desc = 'Payment verified by Daraja',
      paid_at = NOW(),
      updated_at = NOW()
  WHERE id = topup.id;

  INSERT INTO public.st_transactions (
    id,
    tx_code,
    type,
    account_id,
    account_name,
    amount_kes,
    payment_method,
    mpesa_ref,
    status
  ) VALUES (
    'wtop-' || topup.id::TEXT,
    'MP-' || p_mpesa_receipt,
    'WALLET_TOPUP',
    topup.account_id,
    buyer_name,
    topup.amount_kes,
    'Safaricom M-Pesa Daraja',
    p_mpesa_receipt,
    'COMPLETED'
  );

  RETURN jsonb_build_object('ok', TRUE, 'walletBalance', resulting_balance);
END;
$$;

REVOKE ALL ON FUNCTION public.credit_wallet_topup(TEXT, TEXT, NUMERIC, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_wallet_topup(TEXT, TEXT, NUMERIC, TEXT)
  TO service_role;

-- Enable Row Level Security (RLS)
ALTER TABLE public.st_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.st_shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.st_chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.st_chat_control ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.st_wallet_topups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.st_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.st_service_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.st_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.st_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS st_shops_all ON public.st_shops;
DROP POLICY IF EXISTS st_shops_public_read ON public.st_shops;
DROP POLICY IF EXISTS st_shops_owner_inventory_update ON public.st_shops;
DROP POLICY IF EXISTS st_shops_owner_insert ON public.st_shops;
DROP POLICY IF EXISTS st_shops_owner_profile_update ON public.st_shops;
CREATE POLICY st_shops_public_read ON public.st_shops
  FOR SELECT TO anon, authenticated USING (TRUE);
CREATE POLICY st_shops_owner_inventory_update ON public.st_shops
  FOR UPDATE TO authenticated
  USING (public.is_shop_owner_for_authenticated_email(owner_account_id))
  WITH CHECK (public.is_shop_owner_for_authenticated_email(owner_account_id));

REVOKE ALL ON TABLE public.st_shops FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id, owner_account_id, name, area, pinned_address, latitude, longitude, category,
  description, avatar, kyc_verified, schedule_mode, open_days, opens_at, closes_at,
  temp_closed_active, closed_note, is_open, delivery_cost_bearer, delivery_fee_kes,
  rating, review_count, products, created_at, updated_at
) ON TABLE public.st_shops TO anon, authenticated;
GRANT UPDATE (products, updated_at) ON TABLE public.st_shops TO authenticated;

-- The browser can sync only an account whose email is the verified Supabase
-- Auth email. Financial balances are excluded from write privileges.
REVOKE ALL ON TABLE public.st_accounts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.st_accounts TO authenticated;
GRANT INSERT (
  id, email, role, business_type, display_name, phone, location, category,
  description, avatar, doc_type, doc_front, doc_back, kyc_verified,
  kyc_scan_result, pin, wallet_pin, buyer_preferences, created_at, updated_at
) ON TABLE public.st_accounts TO authenticated;
GRANT UPDATE (
  email, role, business_type, display_name, phone, location, category,
  description, avatar, doc_type, doc_front, doc_back, kyc_verified,
  kyc_scan_result, pin, wallet_pin, buyer_preferences, updated_at
) ON TABLE public.st_accounts TO authenticated;
DROP POLICY IF EXISTS st_accounts_all ON public.st_accounts;
DROP POLICY IF EXISTS st_accounts_self_select ON public.st_accounts;
DROP POLICY IF EXISTS st_accounts_self_insert ON public.st_accounts;
DROP POLICY IF EXISTS st_accounts_self_update ON public.st_accounts;
CREATE POLICY st_accounts_self_select ON public.st_accounts
  FOR SELECT TO authenticated
  USING (public.is_authenticated_account(id));
CREATE POLICY st_accounts_self_insert ON public.st_accounts
  FOR INSERT TO authenticated
  WITH CHECK (
    LOWER(email) = LOWER(auth.jwt() ->> 'email')
    AND auth.uid() IS NOT NULL
  );
CREATE POLICY st_accounts_self_update ON public.st_accounts
  FOR UPDATE TO authenticated
  USING (public.is_authenticated_account(id))
  WITH CHECK (
    public.is_authenticated_account(id)
    AND LOWER(email) = LOWER(auth.jwt() ->> 'email')
  );

-- Shop listings are public; only verified owners may create or edit their shop.
-- Inventory updates additionally have column-level grants in the block above.
GRANT INSERT (
  id, owner_account_id, name, area, pinned_address, latitude, longitude,
  category, description, avatar, kyc_verified, schedule_mode, open_days,
  opens_at, closes_at, temp_closed_active, closed_note, is_open,
  delivery_cost_bearer, delivery_fee_kes, rating, review_count, products,
  created_at, updated_at
) ON TABLE public.st_shops TO authenticated;
GRANT UPDATE (
  name, area, pinned_address, latitude, longitude, category, description,
  avatar, kyc_verified, schedule_mode, open_days, opens_at, closes_at,
  temp_closed_active, closed_note, is_open, delivery_cost_bearer,
  delivery_fee_kes, rating, review_count, products, updated_at
) ON TABLE public.st_shops TO authenticated;
CREATE POLICY st_shops_owner_insert ON public.st_shops
  FOR INSERT TO authenticated
  WITH CHECK (public.is_shop_owner_for_authenticated_email(owner_account_id));
CREATE POLICY st_shops_owner_profile_update ON public.st_shops
  FOR UPDATE TO authenticated
  USING (public.is_shop_owner_for_authenticated_email(owner_account_id))
  WITH CHECK (public.is_shop_owner_for_authenticated_email(owner_account_id));

-- Keep unconfigured cloud modules closed until their owner-scoped policies are
-- installed. Table creation does not grant browser access.
REVOKE ALL ON TABLE public.st_chats, public.st_chat_control,
  public.st_services, public.st_service_bookings, public.st_orders,
  public.st_transactions, public.st_wallet_topups
  FROM PUBLIC, anon, authenticated;

-- Enable Supabase Realtime on all 5 tables
DO $$
DECLARE
  target_table TEXT;
BEGIN
  FOREACH target_table IN ARRAY ARRAY[
    'st_accounts', 'st_shops', 'st_chats', 'st_services',
    'st_service_bookings', 'st_orders', 'st_transactions'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = target_table
    ) THEN
      EXECUTE format(
        'ALTER PUBLICATION supabase_realtime ADD TABLE public.%I',
        target_table
      );
    END IF;
  END LOOP;
END $$;

-- Full message payloads retain receipt images, offer metadata, and read state.
ALTER TABLE public.st_chats
  ADD COLUMN IF NOT EXISTS message_data JSONB DEFAULT '{}'::jsonb;