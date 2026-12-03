
CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');

-- PROFILES
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  username text,
  display_name text,
  avatar_url text,
  language text NOT NULL DEFAULT 'es',
  email_notifications boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ROLES
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT, INSERT, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "own profile read" ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE POLICY "read own roles or admin" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin add roles" ON public.user_roles FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin remove roles" ON public.user_roles FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- PLANS
CREATE TABLE public.plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  tagline text NOT NULL DEFAULT '',
  rank int NOT NULL DEFAULT 0,
  price_monthly numeric(10,2) NOT NULL DEFAULT 0,
  price_yearly numeric(10,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  monthly_messages int NOT NULL DEFAULT 100,
  daily_tool_runs int NOT NULL DEFAULT 20,
  monthly_images int NOT NULL DEFAULT 0,
  history_days int,
  max_file_mb int NOT NULL DEFAULT 2,
  priority int NOT NULL DEFAULT 0,
  no_ads boolean NOT NULL DEFAULT false,
  allowed_models text[] NOT NULL DEFAULT '{}',
  features text[] NOT NULL DEFAULT '{}',
  badge text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  is_featured boolean NOT NULL DEFAULT false,
  provider_price_monthly_id text,
  provider_price_yearly_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.plans TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plans TO authenticated;
GRANT ALL ON public.plans TO service_role;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "plans readable" ON public.plans FOR SELECT TO anon, authenticated USING (is_active OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin insert plans" ON public.plans FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin update plans" ON public.plans FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin delete plans" ON public.plans FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- SUBSCRIPTIONS
CREATE TABLE public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  plan_id uuid NOT NULL REFERENCES public.plans(id),
  status text NOT NULL DEFAULT 'active',
  billing_period text NOT NULL DEFAULT 'monthly',
  provider text NOT NULL DEFAULT 'manual',
  provider_subscription_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX subscriptions_user_idx ON public.subscriptions(user_id, status);
GRANT SELECT, INSERT, UPDATE ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own subs read" ON public.subscriptions FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin subs insert" ON public.subscriptions FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin subs update" ON public.subscriptions FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- PAYMENTS
CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  amount numeric(10,2) NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL,
  provider text NOT NULL,
  provider_payment_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payments_user_idx ON public.payments(user_id, created_at DESC);
GRANT SELECT ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own payments read" ON public.payments FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- CONVERSATIONS & MESSAGES
CREATE TABLE public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL DEFAULT 'Nueva conversación',
  model text,
  pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX conversations_user_idx ON public.conversations(user_id, updated_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.conversations TO authenticated;
GRANT ALL ON public.conversations TO service_role;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own conversations select" ON public.conversations FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own conversations insert" ON public.conversations FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own conversations update" ON public.conversations FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own conversations delete" ON public.conversations FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  role text NOT NULL CHECK (role IN ('user','assistant','system')),
  content text NOT NULL DEFAULT '',
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  model text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_conv_idx ON public.messages(conversation_id, created_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own messages select" ON public.messages FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own messages insert" ON public.messages FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = conversation_id AND c.user_id = auth.uid()));
CREATE POLICY "own messages update" ON public.messages FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own messages delete" ON public.messages FOR DELETE TO authenticated USING (user_id = auth.uid());

-- USAGE
CREATE TABLE public.usage_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL,
  provider text,
  model text,
  tool_slug text,
  tokens_in int NOT NULL DEFAULT 0,
  tokens_out int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'ok',
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX usage_user_idx ON public.usage_records(user_id, created_at DESC);
CREATE INDEX usage_created_idx ON public.usage_records(created_at DESC);
GRANT SELECT ON public.usage_records TO authenticated;
GRANT ALL ON public.usage_records TO service_role;
ALTER TABLE public.usage_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own usage read" ON public.usage_records FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

-- TOOLS (admin overrides for code-defined tools)
CREATE TABLE public.tools (
  slug text PRIMARY KEY,
  is_active boolean NOT NULL DEFAULT true,
  min_plan_rank int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tools TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tools TO authenticated;
GRANT ALL ON public.tools TO service_role;
ALTER TABLE public.tools ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tools readable" ON public.tools FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admin tools insert" ON public.tools FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin tools update" ON public.tools FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin tools delete" ON public.tools FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.tool_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  tool_slug text NOT NULL,
  input jsonb NOT NULL DEFAULT '{}'::jsonb,
  output text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tool_runs_user_idx ON public.tool_runs(user_id, tool_slug, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.tool_runs TO authenticated;
GRANT ALL ON public.tool_runs TO service_role;
ALTER TABLE public.tool_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own runs select" ON public.tool_runs FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own runs insert" ON public.tool_runs FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own runs delete" ON public.tool_runs FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  tool_slug text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, tool_slug)
);
GRANT SELECT, INSERT, DELETE ON public.favorites TO authenticated;
GRANT ALL ON public.favorites TO service_role;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own fav select" ON public.favorites FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own fav insert" ON public.favorites FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "own fav delete" ON public.favorites FOR DELETE TO authenticated USING (user_id = auth.uid());

-- ADS
CREATE TABLE public.ads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign text NOT NULL DEFAULT '',
  ad_type text NOT NULL DEFAULT 'text' CHECK (ad_type IN ('text','image')),
  placement text NOT NULL DEFAULT 'sidebar',
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  image_url text,
  link_url text NOT NULL,
  cta text NOT NULL DEFAULT 'Ver más',
  is_active boolean NOT NULL DEFAULT false,
  starts_at timestamptz,
  ends_at timestamptz,
  impressions bigint NOT NULL DEFAULT 0,
  clicks bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ads TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ads TO authenticated;
GRANT ALL ON public.ads TO service_role;
ALTER TABLE public.ads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "active ads readable" ON public.ads FOR SELECT TO anon, authenticated USING (
  (is_active AND (starts_at IS NULL OR starts_at <= now()) AND (ends_at IS NULL OR ends_at >= now()))
  OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin ads insert" ON public.ads FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin ads update" ON public.ads FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin ads delete" ON public.ads FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.record_ad_event(_ad_id uuid, _kind text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _kind = 'impression' THEN
    UPDATE public.ads SET impressions = impressions + 1 WHERE id = _ad_id AND is_active;
  ELSIF _kind = 'click' THEN
    UPDATE public.ads SET clicks = clicks + 1 WHERE id = _ad_id AND is_active;
  END IF;
END $$;
GRANT EXECUTE ON FUNCTION public.record_ad_event(uuid, text) TO anon, authenticated;

-- ANNOUNCEMENTS
CREATE TABLE public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  level text NOT NULL DEFAULT 'info',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.announcements TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.announcements TO authenticated;
GRANT ALL ON public.announcements TO service_role;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "active announcements" ON public.announcements FOR SELECT TO anon, authenticated USING (is_active OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin ann insert" ON public.announcements FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin ann update" ON public.announcements FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin ann delete" ON public.announcements FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- NOTIFICATIONS
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  link text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON public.notifications(user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own notif select" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "own notif update" ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "own notif delete" ON public.notifications FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "admin notif insert" ON public.notifications FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- API PROVIDERS (no keys stored here; keys live in server secrets)
CREATE TABLE public.api_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  purpose text NOT NULL DEFAULT '',
  secret_name text,
  is_enabled boolean NOT NULL DEFAULT true,
  default_model text,
  fallback_models text[] NOT NULL DEFAULT '{}',
  vision_models text[] NOT NULL DEFAULT '{}',
  notes text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.api_providers TO anon;
GRANT SELECT, INSERT, UPDATE ON public.api_providers TO authenticated;
GRANT ALL ON public.api_providers TO service_role;
ALTER TABLE public.api_providers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "providers readable" ON public.api_providers FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admin providers insert" ON public.api_providers FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin providers update" ON public.api_providers FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- SYSTEM SETTINGS
CREATE TABLE public.system_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.system_settings TO anon;
GRANT SELECT, INSERT, UPDATE ON public.system_settings TO authenticated;
GRANT ALL ON public.system_settings TO service_role;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "settings readable" ON public.system_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "admin settings insert" ON public.system_settings FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin settings update" ON public.system_settings FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- AUDIT LOGS
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  target text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_created_idx ON public.audit_logs(created_at DESC);
GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin audit read" ON public.audit_logs FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin audit insert" ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin') AND actor_id = auth.uid());

-- SIGNUP TRIGGER
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name, avatar_url)
  VALUES (NEW.id, NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url')
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user') ON CONFLICT DO NOTHING;
  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (NEW.id, 'Bienvenido a POWERFUL AI', 'Tu cuenta está lista. Empieza una conversación o explora las herramientas.', '/chat');
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- FIRST ADMIN CLAIM (only works while no admin exists)
CREATE OR REPLACE FUNCTION public.claim_first_admin()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN RETURN false; END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (auth.uid(), 'admin') ON CONFLICT DO NOTHING;
  INSERT INTO public.audit_logs (actor_id, action, target) VALUES (auth.uid(), 'claim_first_admin', auth.uid()::text);
  RETURN true;
END $$;
GRANT EXECUTE ON FUNCTION public.claim_first_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_exists()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin')
$$;
GRANT EXECUTE ON FUNCTION public.admin_exists() TO authenticated;

-- CURRENT PLAN
CREATE OR REPLACE FUNCTION public.current_plan_id(_user_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(
    (SELECT s.plan_id FROM public.subscriptions s
      WHERE s.user_id = _user_id AND s.status IN ('active','trialing')
        AND (s.current_period_end IS NULL OR s.current_period_end > now())
      ORDER BY s.created_at DESC LIMIT 1),
    (SELECT id FROM public.plans WHERE slug = 'free' LIMIT 1))
$$;

-- MY USAGE (this calendar month + today)
CREATE OR REPLACE FUNCTION public.my_usage()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'messages_month', (SELECT count(*) FROM public.usage_records WHERE user_id = auth.uid() AND kind IN ('chat','search') AND status = 'ok' AND created_at >= date_trunc('month', now())),
    'tools_today', (SELECT count(*) FROM public.usage_records WHERE user_id = auth.uid() AND kind = 'tool' AND status = 'ok' AND created_at >= date_trunc('day', now())),
    'images_month', (SELECT count(*) FROM public.usage_records WHERE user_id = auth.uid() AND kind = 'image' AND status = 'ok' AND created_at >= date_trunc('month', now())),
    'last_minute', (SELECT count(*) FROM public.usage_records WHERE user_id = auth.uid() AND created_at >= now() - interval '1 minute'),
    'daily', (SELECT COALESCE(jsonb_agg(jsonb_build_object('day', d, 'count', c) ORDER BY d), '[]'::jsonb) FROM (
        SELECT date_trunc('day', created_at)::date AS d, count(*) AS c FROM public.usage_records
        WHERE user_id = auth.uid() AND status = 'ok' AND created_at >= now() - interval '30 days' GROUP BY 1) t),
    'plan_id', public.current_plan_id(auth.uid())
  )
$$;
GRANT EXECUTE ON FUNCTION public.my_usage() TO authenticated;

-- ADMIN STATS
CREATE OR REPLACE FUNCTION public.admin_stats()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN jsonb_build_object(
    'users_total', (SELECT count(*) FROM public.profiles),
    'users_new_30d', (SELECT count(*) FROM public.profiles WHERE created_at >= now() - interval '30 days'),
    'users_active_7d', (SELECT count(DISTINCT user_id) FROM public.usage_records WHERE created_at >= now() - interval '7 days'),
    'subscriptions_active', (SELECT count(*) FROM public.subscriptions WHERE status IN ('active','trialing')),
    'requests_30d', (SELECT count(*) FROM public.usage_records WHERE created_at >= now() - interval '30 days'),
    'errors_30d', (SELECT count(*) FROM public.usage_records WHERE status <> 'ok' AND created_at >= now() - interval '30 days'),
    'tokens_in_30d', (SELECT COALESCE(sum(tokens_in),0) FROM public.usage_records WHERE created_at >= now() - interval '30 days'),
    'tokens_out_30d', (SELECT COALESCE(sum(tokens_out),0) FROM public.usage_records WHERE created_at >= now() - interval '30 days'),
    'revenue_30d', (SELECT COALESCE(sum(amount),0) FROM public.payments WHERE status = 'completed' AND created_at >= now() - interval '30 days'),
    'by_model', (SELECT COALESCE(jsonb_agg(jsonb_build_object('model', model, 'count', c, 'tokens_in', ti, 'tokens_out', tout)), '[]'::jsonb) FROM (
       SELECT COALESCE(model,'—') AS model, count(*) c, sum(tokens_in) ti, sum(tokens_out) tout FROM public.usage_records
       WHERE created_at >= now() - interval '30 days' GROUP BY 1 ORDER BY 2 DESC LIMIT 15) m),
    'daily', (SELECT COALESCE(jsonb_agg(jsonb_build_object('day', d, 'count', c, 'errors', e) ORDER BY d), '[]'::jsonb) FROM (
       SELECT date_trunc('day', created_at)::date d, count(*) c, count(*) FILTER (WHERE status <> 'ok') e FROM public.usage_records
       WHERE created_at >= now() - interval '30 days' GROUP BY 1) t),
    'plans', (SELECT COALESCE(jsonb_agg(jsonb_build_object('name', p.name, 'count', (SELECT count(*) FROM public.subscriptions s WHERE s.plan_id = p.id AND s.status IN ('active','trialing'))) ORDER BY p.rank), '[]'::jsonb) FROM public.plans p)
  );
END $$;
GRANT EXECUTE ON FUNCTION public.admin_stats() TO authenticated;

-- SEED: plans
INSERT INTO public.plans (slug, name, tagline, rank, price_monthly, price_yearly, monthly_messages, daily_tool_runs, monthly_images, history_days, max_file_mb, priority, no_ads, allowed_models, features, badge, is_featured) VALUES
('free','FREE','Acceso básico para empezar',0,0,0,100,15,15,7,2,0,false,
  ARRAY['openai/gpt-oss-20b','llama-3.1-8b-instant','qwen/qwen3.8-27b'],
  ARRAY['Chat con modelos básicos','Herramientas esenciales','Historial de 7 días','Archivos de hasta 2 MB'],'Gratis',false),
('starter','STARTER','Más mensajes y herramientas',1,5,48,500,40,5,30,5,1,false,
  ARRAY['openai/gpt-oss-20b','llama-3.1-8b-instant','llama-3.3-70b-versatile','qwen/qwen3.8-27b'],
  ARRAY['500 mensajes al mes','Más herramientas','Historial de 30 días','Mayor prioridad'],'Starter',false),
('plus','PLUS','Modelos adicionales y sin anuncios',2,9,86.4,1500,80,15,90,10,2,true,
  ARRAY['openai/gpt-oss-20b','openai/gpt-oss-120b','llama-3.1-8b-instant','llama-3.3-70b-versatile','qwen/qwen3.8-27b'],
  ARRAY['1.500 mensajes al mes','Modelos adicionales','Herramientas premium','Sin anuncios','Archivos de hasta 10 MB'],'Plus',false),
('pro','PRO','Acceso avanzado para profesionales',3,15,144,4000,150,40,180,15,3,true,
  ARRAY['openai/gpt-oss-20b','openai/gpt-oss-120b','llama-3.1-8b-instant','llama-3.3-70b-versatile','qwen/qwen3.8-27b'],
  ARRAY['4.000 mensajes al mes','Herramientas profesionales','Historial de 6 meses','Prioridad alta'],'Pro',true),
('ultra','ULTRA','Funciones avanzadas y límites superiores',4,25,240,8000,300,80,365,20,4,true,
  ARRAY['openai/gpt-oss-20b','openai/gpt-oss-120b','llama-3.1-8b-instant','llama-3.3-70b-versatile','qwen/qwen3.8-27b'],
  ARRAY['8.000 mensajes al mes','Límites superiores','Historial de 1 año'],'Ultra',false),
('elite','ELITE','Máxima categoría de funciones',5,39,374.4,15000,500,150,NULL,20,5,true,
  ARRAY['openai/gpt-oss-20b','openai/gpt-oss-120b','llama-3.1-8b-instant','llama-3.3-70b-versatile','qwen/qwen3.8-27b'],
  ARRAY['15.000 mensajes al mes','Historial sin caducidad','Acceso prioritario'],'Elite',false),
('master','MASTER','Para usuarios exigentes',6,59,566.4,25000,800,250,NULL,20,6,true,
  ARRAY['openai/gpt-oss-20b','openai/gpt-oss-120b','llama-3.1-8b-instant','llama-3.3-70b-versatile','qwen/qwen3.8-27b'],
  ARRAY['25.000 mensajes al mes','Funciones exclusivas','Límites configurables'],'Master',false),
('powerful','POWERFUL','Beneficios exclusivos de máxima categoría',7,89,854.4,40000,1200,400,NULL,20,7,true,
  ARRAY['openai/gpt-oss-20b','openai/gpt-oss-120b','llama-3.1-8b-instant','llama-3.3-70b-versatile','qwen/qwen3.8-27b'],
  ARRAY['40.000 mensajes al mes','Herramientas más avanzadas','Beneficios exclusivos'],'Powerful',false),
('legendary','LEGENDARY','Experiencia premium superior',8,129,1238.4,60000,2000,600,NULL,20,8,true,
  ARRAY['openai/gpt-oss-20b','openai/gpt-oss-120b','llama-3.1-8b-instant','llama-3.3-70b-versatile','qwen/qwen3.8-27b'],
  ARRAY['60.000 mensajes al mes','Mayor capacidad configurable','Funciones exclusivas'],'Legendary',false),
('infinity','INFINITY','El plan insignia de POWERFUL AI',9,199,1910.4,100000,3000,1000,NULL,20,9,true,
  ARRAY['openai/gpt-oss-20b','openai/gpt-oss-120b','llama-3.1-8b-instant','llama-3.3-70b-versatile','qwen/qwen3.8-27b'],
  ARRAY['100.000 mensajes al mes (límite real de la infraestructura)','Prioridad superior','Todas las funciones compatibles'],'Infinity',false);

-- SEED: providers and settings
INSERT INTO public.api_providers (slug, name, purpose, secret_name, default_model, fallback_models, vision_models, notes) VALUES
('groq','Groq','Chat, herramientas de texto, búsqueda web y visión','GROQ_API_KEY','openai/gpt-oss-20b',
  ARRAY['openai/gpt-oss-120b','llama-3.3-70b-versatile','qwen/qwen3.8-27b','llama-3.1-8b-instant'],
  ARRAY['qwen/qwen3.8-27b','meta-llama/llama-4-scout-17b-16e-instruct'],
  'Si un modelo agota su cuota, el servidor cambia automáticamente al siguiente disponible.'),
('lovable-ai','Lovable AI','Generación de imágenes',NULL,'openai/gpt-image-2.5-sunburst','{}','{}','Integrado, sin clave adicional.');

INSERT INTO public.system_settings (key, value) VALUES
('yearly_discount_percent', '20'::jsonb),
('ads_enabled', 'true'::jsonb),
('rate_limit_per_minute', '20'::jsonb),
('payments_enabled', 'false'::jsonb);
