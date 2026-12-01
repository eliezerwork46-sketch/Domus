-- ============================================================================
-- DOMUS · Migración 0002: Row-Level Security (Whitelist 2 Emails) + pg_cron 06:30 BRT
-- Ejecutar en Supabase SQL Editor al pasar a producción en sa-east-1.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_authorized_family_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.household_members hm
    WHERE lower(hm.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'household_members', 'pluggy_connections', 'accounts', 'credit_card_bills',
    'categories', 'budget_limits', 'transactions', 'financial_goals',
    'investments', 'investment_valuations', 'payroll_rules', 'pix_memory_rules',
    'credit_score_logs', 'raw_open_finance_vault', 'irpf_annual_snapshots',
    'macro_series', 'br_holidays', 'cycle_snapshots', 'push_subscriptions'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format(
      'DROP POLICY IF EXISTS family_only_%I ON public.%I;
       CREATE POLICY family_only_%I ON public.%I
       FOR ALL TO authenticated
       USING (public.is_authorized_family_member())
       WITH CHECK (public.is_authorized_family_member());',
      tbl, tbl, tbl, tbl
    );
  END LOOP;
END $$;

-- ============================================================================
-- Programación Opción 1 Aprobada: 1 Lectura Diaria (06:30 BRT = 09:30 UTC)
-- Consume 0 fichas del Banco Central (solo GET incremental sobre caché Pluggy)
-- y mantiene activa la instancia gratuita de Supabase los 365 días del año.
-- ============================================================================
-- CREATE EXTENSION IF NOT EXISTS pg_cron;
-- CREATE EXTENSION IF NOT EXISTS pg_net;
--
-- SELECT cron.schedule(
--   'domus-daily-0630-brt',
--   '30 9 * * *',
--   $$
--   SELECT net.http_post(
--     url := 'https://TU-DOMINIO.vercel.app/api/cron/daily-sync',
--     headers := jsonb_build_object(
--       'Content-Type', 'application/json',
--       'Authorization', 'Bearer REEMPLAZAR_CON_CRON_SECRET'
--     ),
--     body := '{"mode":"daily_cache_read"}'::jsonb
--   );
--   $$
-- );
