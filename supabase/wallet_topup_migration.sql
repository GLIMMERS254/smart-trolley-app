-- Run in the Supabase SQL Editor before enabling Daraja wallet top-ups.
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

ALTER TABLE public.st_wallet_topups ENABLE ROW LEVEL SECURITY;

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
