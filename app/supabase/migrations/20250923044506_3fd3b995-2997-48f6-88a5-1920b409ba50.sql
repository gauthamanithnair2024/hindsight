-- Add referral management fields to referrers table
ALTER TABLE public.referrers 
ADD COLUMN owner_name TEXT,
ADD COLUMN owner_email TEXT,
ADD COLUMN cost_per_account INTEGER DEFAULT 0,
ADD COLUMN description TEXT;

-- Create referral_stats view for easy tracking
CREATE OR REPLACE VIEW public.referral_stats AS
SELECT 
  r.id,
  r.referral_code,
  r.user_id,
  r.owner_name,
  r.owner_email,
  r.cost_per_account,
  r.description,
  r.is_active,
  r.created_at,
  COUNT(ref.id) as total_signups,
  COALESCE(SUM(sa_count.account_count), 0) as total_accounts,
  COALESCE(SUM(sa_count.account_count * r.cost_per_account), 0) as total_revenue
FROM public.referrers r
LEFT JOIN public.referrals ref ON r.referral_code = ref.referrer_code
LEFT JOIN (
  SELECT 
    p.id as user_id,
    COUNT(sa.id) as account_count
  FROM public.profiles p
  LEFT JOIN public.social_accounts sa ON p.id = sa.client_id
  GROUP BY p.id
) sa_count ON ref.referee_user_id = sa_count.user_id
GROUP BY r.id, r.referral_code, r.user_id, r.owner_name, r.owner_email, r.cost_per_account, r.description, r.is_active, r.created_at;

-- Update referrers table RLS to allow super admins to manage all referral codes
CREATE POLICY "Super admins can manage all referral codes"
ON public.referrers
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND "SUPER_ADMIN" = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND "SUPER_ADMIN" = true
  )
);