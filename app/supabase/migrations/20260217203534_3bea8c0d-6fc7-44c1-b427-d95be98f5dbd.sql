
-- Create scheduled report settings table
CREATE TABLE public.scheduled_report_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  account_id uuid NOT NULL REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  is_active boolean NOT NULL DEFAULT true,
  frequency text NOT NULL DEFAULT 'weekly',
  notify_email text,
  include_growth boolean NOT NULL DEFAULT true,
  include_engagement boolean NOT NULL DEFAULT true,
  include_top_posts boolean NOT NULL DEFAULT true,
  include_posting_times boolean NOT NULL DEFAULT true,
  last_sent_at timestamp with time zone,
  next_send_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(user_id, account_id)
);

-- Enable RLS
ALTER TABLE public.scheduled_report_settings ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view their own scheduled reports"
  ON public.scheduled_report_settings FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own scheduled reports"
  ON public.scheduled_report_settings FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own scheduled reports"
  ON public.scheduled_report_settings FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own scheduled reports"
  ON public.scheduled_report_settings FOR DELETE
  USING (auth.uid() = user_id);

CREATE POLICY "Service can manage all scheduled reports"
  ON public.scheduled_report_settings FOR ALL
  USING (true)
  WITH CHECK (true);

-- Trigger for updated_at
CREATE TRIGGER update_scheduled_report_settings_updated_at
  BEFORE UPDATE ON public.scheduled_report_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-compute next_send_at on insert/update
CREATE OR REPLACE FUNCTION public.compute_next_send_at()
  RETURNS trigger
  LANGUAGE plpgsql
  SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.is_active THEN
    NEW.next_send_at := CASE NEW.frequency
      WHEN 'daily' THEN COALESCE(NEW.last_sent_at, now()) + INTERVAL '1 day'
      WHEN 'weekly' THEN COALESCE(NEW.last_sent_at, now()) + INTERVAL '7 days'
      WHEN 'biweekly' THEN COALESCE(NEW.last_sent_at, now()) + INTERVAL '14 days'
      WHEN 'monthly' THEN COALESCE(NEW.last_sent_at, now()) + INTERVAL '30 days'
      ELSE COALESCE(NEW.last_sent_at, now()) + INTERVAL '7 days'
    END;
  ELSE
    NEW.next_send_at := NULL;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER compute_scheduled_report_next_send
  BEFORE INSERT OR UPDATE ON public.scheduled_report_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.compute_next_send_at();
