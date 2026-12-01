-- Remove comment automation feature (UI + worker dispatcher + DB objects).
-- This drops:
-- - zernio_comment_automation (master enable + per-account template settings)
-- - zernio_comment_flows (per-post/all-post keyword flow definitions)
-- - zernio_comment_flow_rules (keyword/catch-all steps and reply templates)

DROP FUNCTION IF EXISTS public.set_zernio_comment_flows_updated_at();
DROP FUNCTION IF EXISTS public.set_zernio_comment_automation_updated_at();

DROP TABLE IF EXISTS public.zernio_comment_flow_rules;
DROP TABLE IF EXISTS public.zernio_comment_flows;
DROP TABLE IF EXISTS public.zernio_comment_automation;

