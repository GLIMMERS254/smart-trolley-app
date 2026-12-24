-- Apply once in Supabase SQL Editor to persist buyer preferences and shop map pins.
ALTER TABLE public.st_accounts
  ADD COLUMN IF NOT EXISTS buyer_preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS business_type TEXT DEFAULT 'shop';

ALTER TABLE public.st_shops
  ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
