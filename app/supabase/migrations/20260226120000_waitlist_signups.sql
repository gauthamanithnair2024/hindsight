-- Waitlist signups table for validating app idea and collecting emails
-- Ensure updated_at trigger function exists (idempotent; may already exist from earlier migrations)
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE TABLE public.waitlist_signups (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  email text NOT NULL,
  full_name text NULL,
  source text NULL,
  referral_code text NULL,
  answers jsonb NULL,
  ip_address inet NULL,
  user_agent text NULL,
  country text NULL,
  consent_marketing boolean NULL DEFAULT false,
  subscribed boolean GENERATED ALWAYS AS (consent_marketing) STORED,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  instagram_username text NULL,
  instagram_url text NULL,
  tiktok_username text NULL,
  tiktok_url text NULL,
  social_summary jsonb NULL,
  priority_score integer NULL,
  priority_reason text NULL,
  signup_order integer NULL,
  CONSTRAINT waitlist_signups_pkey PRIMARY KEY (id),
  CONSTRAINT waitlist_signups_email_key UNIQUE (email)
) TABLESPACE pg_default;

CREATE INDEX IF NOT EXISTS idx_waitlist_email ON public.waitlist_signups USING btree (email) TABLESPACE pg_default;
CREATE INDEX IF NOT EXISTS idx_waitlist_created_at ON public.waitlist_signups USING btree (created_at) TABLESPACE pg_default;

-- Trigger: set updated_at on UPDATE
CREATE TRIGGER set_timestamp_on_waitlist
  BEFORE UPDATE ON public.waitlist_signups
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Trigger: set signup_order on INSERT (next sequential number)
CREATE OR REPLACE FUNCTION public.set_waitlist_signup_order()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path TO 'public'
AS $function$
BEGIN
  NEW.signup_order := (SELECT COALESCE(MAX(signup_order), 0) + 1 FROM public.waitlist_signups);
  RETURN NEW;
END;
$function$;

CREATE TRIGGER set_signup_order_on_waitlist
  BEFORE INSERT ON public.waitlist_signups
  FOR EACH ROW
  EXECUTE FUNCTION public.set_waitlist_signup_order();

-- RLS
ALTER TABLE public.waitlist_signups ENABLE ROW LEVEL SECURITY;

-- Allow anonymous insert (landing waitlist form)
CREATE POLICY "Anyone can join waitlist"
  ON public.waitlist_signups
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- Allow admins to view waitlist signups (JWT claim user_role = 'admin' to avoid is_admin() signature conflicts)
CREATE POLICY "Admins can view waitlist signups"
  ON public.waitlist_signups
  FOR SELECT
  TO authenticated
  USING ((auth.jwt() ->> 'user_role') = 'admin');

-- Service role retains full access by default
GRANT ALL ON public.waitlist_signups TO service_role;
