
-- Watchlist alert settings
CREATE TABLE public.watchlist_alert_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  account_id uuid NOT NULL REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  alert_on_follower_change boolean NOT NULL DEFAULT true,
  follower_change_threshold integer NOT NULL DEFAULT 5,
  alert_on_engagement_spike boolean NOT NULL DEFAULT true,
  alert_on_new_posts boolean NOT NULL DEFAULT true,
  email_enabled boolean NOT NULL DEFAULT true,
  notify_email text,
  is_active boolean NOT NULL DEFAULT true,
  last_alerted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, account_id)
);

ALTER TABLE public.watchlist_alert_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own alert settings"
  ON public.watchlist_alert_settings FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own alert settings"
  ON public.watchlist_alert_settings FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own alert settings"
  ON public.watchlist_alert_settings FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own alert settings"
  ON public.watchlist_alert_settings FOR DELETE
  USING (auth.uid() = user_id);

-- Watchlist alert logs
CREATE TABLE public.watchlist_alert_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  account_id uuid NOT NULL REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  alert_type text NOT NULL,
  alert_data jsonb,
  email_sent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.watchlist_alert_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own alert logs"
  ON public.watchlist_alert_logs FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Service can insert alert logs"
  ON public.watchlist_alert_logs FOR INSERT
  WITH CHECK (true);

-- Trigger for updated_at
CREATE TRIGGER update_watchlist_alert_settings_updated_at
  BEFORE UPDATE ON public.watchlist_alert_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
