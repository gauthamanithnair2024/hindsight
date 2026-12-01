-- One Zernio workspace per HindSight user (client). Social login connections stay separate from tracked social_accounts.

-- Remove duplicate rows per user; keep the most recently created.
DELETE FROM public.zernio_user_profiles z
WHERE z.id NOT IN (
  SELECT DISTINCT ON (user_id) id
  FROM public.zernio_user_profiles
  ORDER BY user_id, created_at DESC NULLS LAST, id DESC
);

ALTER TABLE public.zernio_user_profiles
  DROP CONSTRAINT IF EXISTS zernio_user_profiles_user_id_zernio_profile_id_key;

ALTER TABLE public.zernio_user_profiles
  ADD CONSTRAINT zernio_user_profiles_user_id_key UNIQUE (user_id);

COMMENT ON TABLE public.zernio_user_profiles IS 'At most one Zernio profile per user; login-connected social accounts only (not Influencer Hub / social_accounts).';
