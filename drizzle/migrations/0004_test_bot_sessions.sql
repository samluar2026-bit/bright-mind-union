-- Isolated Test Bot balances. These sessions never map to a real user account.
CREATE TABLE IF NOT EXISTS public.test_bot_sessions (
  session_id uuid PRIMARY KEY,
  credits_remaining integer NOT NULL DEFAULT 100000 CHECK (credits_remaining >= 0),
  purpose text NOT NULL DEFAULT '',
  instructions text NOT NULL DEFAULT '',
  input_tokens bigint NOT NULL DEFAULT 0,
  output_tokens bigint NOT NULL DEFAULT 0,
  last_model text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.test_bot_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.test_bot_sessions FROM anon, authenticated;
GRANT ALL ON public.test_bot_sessions TO service_role;

CREATE OR REPLACE FUNCTION public.consume_test_bot_credits(
  p_session_id uuid,
  p_amount integer,
  p_input_tokens integer,
  p_output_tokens integer,
  p_model text
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  remaining integer;
BEGIN
  IF p_amount < 1 OR p_input_tokens < 0 OR p_output_tokens < 0 THEN
    RAISE EXCEPTION 'Invalid Test Bot credit charge';
  END IF;

  UPDATE public.test_bot_sessions
  SET credits_remaining = credits_remaining - p_amount,
      input_tokens = input_tokens + p_input_tokens,
      output_tokens = output_tokens + p_output_tokens,
      last_model = p_model,
      last_seen_at = now()
  WHERE session_id = p_session_id
    AND credits_remaining >= p_amount
  RETURNING credits_remaining INTO remaining;

  IF remaining IS NULL THEN
    UPDATE public.test_bot_sessions
    SET credits_remaining = 0, last_seen_at = now()
    WHERE session_id = p_session_id
    RETURNING credits_remaining INTO remaining;
  END IF;

  RETURN remaining;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_test_bot_credits(uuid, integer, integer, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_test_bot_credits(uuid, integer, integer, integer, text) TO service_role;
