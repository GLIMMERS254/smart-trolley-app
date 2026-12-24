-- Run once in the Supabase SQL Editor for databases created before the service portal.
ALTER TABLE public.st_chats
  ADD COLUMN IF NOT EXISTS message_data JSONB DEFAULT '{}'::jsonb;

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
CREATE INDEX IF NOT EXISTS idx_st_service_bookings_provider
  ON public.st_service_bookings (provider_id, created_at DESC);

ALTER TABLE public.st_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.st_service_bookings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'st_services_all') THEN
    CREATE POLICY st_services_all ON public.st_services FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'st_service_bookings_all') THEN
    CREATE POLICY st_service_bookings_all ON public.st_service_bookings FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'st_services'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.st_services;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'st_service_bookings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.st_service_bookings;
  END IF;
END $$;
