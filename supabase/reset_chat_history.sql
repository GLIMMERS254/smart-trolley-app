-- DESTRUCTIVE, ONE-TIME ACTION: permanently removes every Smart Trolley chat message.
-- Run manually in the Supabase SQL Editor only after confirming that all users' chat
-- history may be deleted. This records a reset marker so apps clear cached messages
-- on their next successful cloud sync.
BEGIN;

CREATE TABLE IF NOT EXISTS public.st_chat_control (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  reset_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.st_chat_control ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE policyname = 'st_chat_control_read'
      AND tablename = 'st_chat_control'
  ) THEN
    CREATE POLICY st_chat_control_read ON public.st_chat_control
      FOR SELECT USING (true);
  END IF;
END $$;

DELETE FROM public.st_chats;
INSERT INTO public.st_chat_control (id, reset_at)
VALUES (TRUE, NOW())
ON CONFLICT (id) DO UPDATE SET reset_at = EXCLUDED.reset_at;

COMMIT;
