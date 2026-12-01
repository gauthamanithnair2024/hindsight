
-- Create campaigns table
CREATE TABLE public.campaigns (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  start_date timestamp with time zone NOT NULL,
  end_date timestamp with time zone NOT NULL,
  status text NOT NULL DEFAULT 'active',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Create campaign_accounts junction table with baseline snapshots
CREATE TABLE public.campaign_accounts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  campaign_id uuid NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  baseline_followers integer,
  baseline_engagement_rate double precision,
  baseline_total_likes integer,
  baseline_total_comments integer,
  baseline_total_views integer,
  current_followers integer,
  current_engagement_rate double precision,
  current_total_likes integer,
  current_total_comments integer,
  current_total_views integer,
  last_synced_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(campaign_id, account_id)
);

-- Enable RLS
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_accounts ENABLE ROW LEVEL SECURITY;

-- Campaigns RLS
CREATE POLICY "Users can view their own campaigns"
  ON public.campaigns FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own campaigns"
  ON public.campaigns FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own campaigns"
  ON public.campaigns FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own campaigns"
  ON public.campaigns FOR DELETE
  USING (auth.uid() = user_id);

-- Campaign accounts RLS (via campaign ownership)
CREATE POLICY "Users can view their campaign accounts"
  ON public.campaign_accounts FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.campaigns 
    WHERE campaigns.id = campaign_accounts.campaign_id 
    AND campaigns.user_id = auth.uid()
  ));

CREATE POLICY "Users can add accounts to their campaigns"
  ON public.campaign_accounts FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.campaigns 
    WHERE campaigns.id = campaign_accounts.campaign_id 
    AND campaigns.user_id = auth.uid()
  ));

CREATE POLICY "Users can update their campaign accounts"
  ON public.campaign_accounts FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.campaigns 
    WHERE campaigns.id = campaign_accounts.campaign_id 
    AND campaigns.user_id = auth.uid()
  ));

CREATE POLICY "Users can remove accounts from their campaigns"
  ON public.campaign_accounts FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM public.campaigns 
    WHERE campaigns.id = campaign_accounts.campaign_id 
    AND campaigns.user_id = auth.uid()
  ));

-- Trigger for updated_at
CREATE TRIGGER update_campaigns_updated_at
  BEFORE UPDATE ON public.campaigns
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
