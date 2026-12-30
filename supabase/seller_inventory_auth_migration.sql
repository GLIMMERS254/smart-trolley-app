-- Allow public shop listings, but limit cloud inventory writes to verified
-- Supabase email accounts that own the shop.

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

ALTER TABLE public.st_shops ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS st_shops_all ON public.st_shops;
DROP POLICY IF EXISTS st_shops_public_read ON public.st_shops;
DROP POLICY IF EXISTS st_shops_owner_inventory_update ON public.st_shops;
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
