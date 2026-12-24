-- Run in the Supabase SQL Editor to persist checkout line items and delivery details.
ALTER TABLE public.st_orders
  ADD COLUMN IF NOT EXISTS items JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS order_data JSONB NOT NULL DEFAULT '{}'::jsonb;
