CREATE TABLE public.permanent_pro_accounts (
  user_id uuid PRIMARY KEY,
  granted_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.permanent_pro_accounts TO authenticated;
GRANT ALL ON public.permanent_pro_accounts TO service_role;
ALTER TABLE public.permanent_pro_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own permanent Pro grant" ON public.permanent_pro_accounts FOR SELECT TO authenticated USING (user_id = auth.uid());
INSERT INTO public.permanent_pro_accounts (user_id)
SELECT id FROM auth.users WHERE lower(email) = 'bugtishop@gmail.com' AND email_confirmed_at IS NOT NULL
ON CONFLICT (user_id) DO NOTHING;
CREATE OR REPLACE FUNCTION public.preserve_permanent_pro_entitlement()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.permanent_pro_accounts p
    JOIN auth.users u ON u.id = p.user_id
    WHERE NEW.app_user_id = p.user_id::text
      OR (NEW.app_user_id = lower(u.email) AND u.email_confirmed_at IS NOT NULL)
  ) THEN
    NEW.is_active := true;
    NEW.product_id := 'web_premium_unlock';
    NEW.expires_at := '9999-12-31T23:59:59Z'::timestamptz;
    NEW.grace_period_expires_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.preserve_permanent_pro_entitlement() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER preserve_permanent_pro_entitlement BEFORE INSERT OR UPDATE ON public.user_entitlements FOR EACH ROW EXECUTE FUNCTION public.preserve_permanent_pro_entitlement();
INSERT INTO public.user_entitlements (app_user_id, is_active, product_id, expires_at)
SELECT p.user_id::text, true, 'web_premium_unlock', '9999-12-31T23:59:59Z'::timestamptz FROM public.permanent_pro_accounts p
ON CONFLICT (app_user_id) DO UPDATE SET is_active = EXCLUDED.is_active, product_id = EXCLUDED.product_id, expires_at = EXCLUDED.expires_at;
INSERT INTO public.user_entitlements (app_user_id, is_active, product_id, expires_at)
SELECT lower(u.email), true, 'web_premium_unlock', '9999-12-31T23:59:59Z'::timestamptz FROM public.permanent_pro_accounts p JOIN auth.users u ON u.id = p.user_id WHERE u.email_confirmed_at IS NOT NULL
ON CONFLICT (app_user_id) DO UPDATE SET is_active = EXCLUDED.is_active, product_id = EXCLUDED.product_id, expires_at = EXCLUDED.expires_at;