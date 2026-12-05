-- Smart Memory: per-user opt-in settings and private remembered facts.
-- The chat pipeline writes memories with the server-side service role client.
-- Users can only read/delete their own memories and manage their own setting.

CREATE TABLE IF NOT EXISTS public.user_memory_settings (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_memories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS user_memories_user_created_idx
  ON public.user_memories (user_id, created_at DESC);

ALTER TABLE public.user_memory_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_memories ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.user_memory_settings FROM anon, authenticated;
REVOKE ALL ON public.user_memories FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON public.user_memory_settings TO authenticated;
GRANT SELECT, DELETE ON public.user_memories TO authenticated;
GRANT ALL ON public.user_memory_settings TO service_role;
GRANT ALL ON public.user_memories TO service_role;

DROP POLICY IF EXISTS user_memory_settings_select_own ON public.user_memory_settings;
CREATE POLICY user_memory_settings_select_own
  ON public.user_memory_settings FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

DROP POLICY IF EXISTS user_memory_settings_insert_own ON public.user_memory_settings;
CREATE POLICY user_memory_settings_insert_own
  ON public.user_memory_settings FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

DROP POLICY IF EXISTS user_memory_settings_update_own ON public.user_memory_settings;
CREATE POLICY user_memory_settings_update_own
  ON public.user_memory_settings FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) = false)
  WITH CHECK (user_id = auth.uid() AND COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

DROP POLICY IF EXISTS user_memories_select_own ON public.user_memories;
CREATE POLICY user_memories_select_own
  ON public.user_memories FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);

DROP POLICY IF EXISTS user_memories_delete_own ON public.user_memories;
CREATE POLICY user_memories_delete_own
  ON public.user_memories FOR DELETE TO authenticated
  USING (user_id = auth.uid() AND COALESCE((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);
