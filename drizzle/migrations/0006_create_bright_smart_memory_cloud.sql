CREATE TABLE IF NOT EXISTS public.user_memory_settings (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  enabled BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.user_memory_settings TO authenticated;
GRANT ALL ON public.user_memory_settings TO service_role;

ALTER TABLE public.user_memory_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their own memory settings" ON public.user_memory_settings;
CREATE POLICY "Users can read their own memory settings"
  ON public.user_memory_settings FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own memory settings" ON public.user_memory_settings;
CREATE POLICY "Users can insert their own memory settings"
  ON public.user_memory_settings FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own memory settings" ON public.user_memory_settings;
CREATE POLICY "Users can update their own memory settings"
  ON public.user_memory_settings FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.user_memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(btrim(content)) BETWEEN 8 AND 240),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, DELETE ON public.user_memories TO authenticated;
GRANT ALL ON public.user_memories TO service_role;

ALTER TABLE public.user_memories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their own memories" ON public.user_memories;
CREATE POLICY "Users can read their own memories"
  ON public.user_memories FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own memories" ON public.user_memories;
CREATE POLICY "Users can insert their own memories"
  ON public.user_memories FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own memories" ON public.user_memories;
CREATE POLICY "Users can delete their own memories"
  ON public.user_memories FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS user_memories_user_created_idx
  ON public.user_memories (user_id, created_at DESC);