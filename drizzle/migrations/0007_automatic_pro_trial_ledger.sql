CREATE TABLE public.pro_trial_ledger (
 identity_key text PRIMARY KEY,
 started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 welcome_seen boolean NOT NULL DEFAULT false,
 expiry_seen boolean NOT NULL DEFAULT false,
 friday_seen date
);
GRANT ALL ON public.pro_trial_ledger TO service_role;
ALTER TABLE public.pro_trial_ledger ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.check_pro_trial(p_install_token text, p_legacy_device text DEFAULT NULL, p_timezone text DEFAULT 'UTC', p_ack text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 keys text[]; k text; uid uuid := auth.uid(); email text := lower(coalesce(auth.jwt()->>'email',''));
 t timestamptz := clock_timestamp(); started timestamptz; legacy timestamptz;
 zone text; today date; welcome boolean; expired boolean; friday date;
BEGIN
 IF p_install_token IS NULL OR p_install_token !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'invalid installation token'; END IF;
 IF p_ack IS NOT NULL AND p_ack NOT IN ('welcome','expired','friday') THEN RAISE EXCEPTION 'invalid acknowledgement'; END IF;
 keys := ARRAY['install:' || md5(p_install_token)];
 IF uid IS NOT NULL THEN
  keys := array_append(keys, 'account:' || uid::text);
  IF email <> '' THEN keys := array_append(keys, 'email:' || md5(email)); END IF;
 END IF;
 FOR k IN SELECT unnest(keys) ORDER BY 1 LOOP
  PERFORM pg_advisory_xact_lock(hashtextextended('pro-trial:' || k,0));
 END LOOP;
 SELECT min(started_at), bool_or(welcome_seen), bool_or(expiry_seen), max(friday_seen)
 INTO started,welcome,expired,friday FROM public.pro_trial_ledger WHERE identity_key=ANY(keys);
 SELECT min(trial_started_at) INTO legacy FROM public.user_lifetime_counters
 WHERE trial_started_at IS NOT NULL AND trial_started_at <= t AND (
  (uid IS NOT NULL AND identifier_type='email' AND identifier=email)
  OR (p_legacy_device IS NOT NULL AND length(p_legacy_device) BETWEEN 8 AND 256 AND identifier_type='device' AND identifier=p_legacy_device)
 );
 started := least(coalesce(started,t),coalesce(legacy,t));
 zone := CASE WHEN EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=p_timezone) THEN p_timezone ELSE 'UTC' END;
 today := (t AT TIME ZONE zone)::date;
 FOREACH k IN ARRAY keys LOOP
  INSERT INTO public.pro_trial_ledger(identity_key,started_at,welcome_seen,expiry_seen,friday_seen)
  VALUES(k,started,coalesce(welcome,false) OR p_ack IS NOT DISTINCT FROM 'welcome',coalesce(expired,false) OR p_ack IS NOT DISTINCT FROM 'expired',CASE WHEN p_ack='friday' THEN today ELSE friday END)
  ON CONFLICT(identity_key) DO UPDATE SET started_at=least(pro_trial_ledger.started_at,excluded.started_at),welcome_seen=excluded.welcome_seen,expiry_seen=excluded.expiry_seen,friday_seen=excluded.friday_seen;
 END LOOP;
 RETURN jsonb_build_object('startedAt',started,'expiresAt',started+interval '72 hours','serverNow',t,
  'active',t < started+interval '72 hours',
  'showWelcome',t < started+interval '72 hours' AND NOT coalesce(welcome,false) AND p_ack IS DISTINCT FROM 'welcome',
  'showExpired',t >= started+interval '72 hours' AND NOT coalesce(expired,false) AND p_ack IS DISTINCT FROM 'expired',
  'showFriday',extract(isodow FROM today)=5 AND friday IS DISTINCT FROM today AND p_ack IS DISTINCT FROM 'friday');
END $$;
REVOKE ALL ON FUNCTION public.check_pro_trial(text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_pro_trial(text,text,text,text) TO anon, authenticated, service_role;