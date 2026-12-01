
-- Fix referral_stats view to use SECURITY INVOKER
DROP VIEW IF EXISTS public.referral_stats CASCADE;

CREATE VIEW public.referral_stats
WITH (security_invoker = true)
AS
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
  count(ref.id) AS total_signups,
  COALESCE(sum(sa_count.account_count), 0::numeric) AS total_accounts,
  COALESCE(sum(sa_count.account_count * r.cost_per_account), 0::numeric) AS total_revenue
FROM public.referrers r
LEFT JOIN public.referrals ref ON r.referral_code = ref.referrer_code
LEFT JOIN (
  SELECT p.id AS user_id, count(sa.id) AS account_count
  FROM public.profiles p
  LEFT JOIN public.social_accounts sa ON p.id = sa.client_id
  GROUP BY p.id
) sa_count ON ref.referee_user_id = sa_count.user_id
GROUP BY r.id, r.referral_code, r.user_id, r.owner_name, r.owner_email, 
         r.cost_per_account, r.description, r.is_active, r.created_at;

-- Grant appropriate permissions
GRANT SELECT ON public.referral_stats TO authenticated;
GRANT ALL ON public.referral_stats TO service_role;
REVOKE ALL ON public.referral_stats FROM anon;
