ALTER TABLE public.onboarding_events ADD COLUMN IF NOT EXISTS device_id text CHECK (device_id IS NULL OR char_length(device_id) <= 80);
CREATE INDEX IF NOT EXISTS onboarding_events_device_id_idx ON public.onboarding_events (device_id);

CREATE TABLE public.onboarding_test_devices (
  device_id text PRIMARY KEY CHECK (char_length(device_id) BETWEEN 1 AND 80),
  added_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.onboarding_test_devices TO service_role;
ALTER TABLE public.onboarding_test_devices ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.register_onboarding_test_device(p_device_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR p_device_id IS NULL OR char_length(p_device_id) NOT BETWEEN 1 AND 80 THEN
    RETURN false;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.permanent_pro_accounts WHERE user_id = auth.uid()) THEN
    RETURN false;
  END IF;
  INSERT INTO public.onboarding_test_devices (device_id, added_by)
  VALUES (p_device_id, auth.uid())
  ON CONFLICT (device_id) DO NOTHING;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.register_onboarding_test_device(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_onboarding_test_device(text) TO authenticated, service_role;

CREATE OR REPLACE VIEW public.onboarding_funnel AS
WITH excluded AS (
  SELECT DISTINCT e.session_id
  FROM public.onboarding_events e
  WHERE e.device_id IN (SELECT device_id FROM public.onboarding_test_devices)
     OR e.user_id IN (SELECT user_id FROM public.permanent_pro_accounts)
), events AS (
  SELECT e.* FROM public.onboarding_events e
  WHERE e.session_id NOT IN (SELECT session_id FROM excluded)
), screens AS (
  SELECT session_id, screen, min(created_at) AS first_seen
  FROM events WHERE event = 'screen' AND screen IS NOT NULL
  GROUP BY session_id, screen
), sessions AS (
  SELECT session_id,
    bool_or(event = 'completed') AS finished,
    (array_agg(screen ORDER BY created_at DESC, seq DESC) FILTER (WHERE event = 'screen'))[1] AS last_screen
  FROM events GROUP BY session_id
), time_spent AS (
  SELECT name AS screen, round(avg(ms_on_screen) / 1000.0, 1) AS avg_seconds
  FROM events WHERE event = 'screen_time' AND ms_on_screen IS NOT NULL
  GROUP BY name
)
SELECT s.screen,
  count(*) AS people_reached,
  count(*) FILTER (WHERE NOT se.finished AND se.last_screen = s.screen) AS left_here,
  t.avg_seconds AS avg_seconds_spent
FROM screens s
JOIN sessions se USING (session_id)
LEFT JOIN time_spent t ON t.screen = s.screen
GROUP BY s.screen, t.avg_seconds
ORDER BY (count(*)) DESC;
REVOKE ALL ON public.onboarding_funnel FROM anon, authenticated;