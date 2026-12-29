CREATE TABLE public.onboarding_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  session_id uuid NOT NULL,
  user_id uuid,
  seq integer NOT NULL DEFAULT 0,
  event text NOT NULL,
  screen text,
  name text,
  ms_on_screen integer,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  language text,
  platform text,
  CONSTRAINT onboarding_events_event_len CHECK (char_length(event) BETWEEN 1 AND 40),
  CONSTRAINT onboarding_events_screen_len CHECK (screen IS NULL OR char_length(screen) <= 60),
  CONSTRAINT onboarding_events_name_len CHECK (name IS NULL OR char_length(name) <= 120),
  CONSTRAINT onboarding_events_language_len CHECK (language IS NULL OR char_length(language) <= 20),
  CONSTRAINT onboarding_events_platform_len CHECK (platform IS NULL OR char_length(platform) <= 20),
  CONSTRAINT onboarding_events_detail_size CHECK (pg_column_size(detail) <= 2000)
);
CREATE INDEX onboarding_events_session_idx ON public.onboarding_events (session_id, created_at);
CREATE INDEX onboarding_events_created_idx ON public.onboarding_events (created_at DESC);

GRANT INSERT ON public.onboarding_events TO anon, authenticated;
GRANT ALL ON public.onboarding_events TO service_role;
ALTER TABLE public.onboarding_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-out app can record onboarding steps" ON public.onboarding_events
  FOR INSERT TO anon WITH CHECK (user_id IS NULL);
CREATE POLICY "Signed-in app can record own onboarding steps" ON public.onboarding_events
  FOR INSERT TO authenticated WITH CHECK (user_id IS NULL OR user_id = (select auth.uid()));

CREATE VIEW public.onboarding_funnel WITH (security_invoker = true) AS
WITH screens AS (
  SELECT session_id, screen, min(created_at) AS first_seen
  FROM public.onboarding_events WHERE event = 'screen' AND screen IS NOT NULL
  GROUP BY session_id, screen
), sessions AS (
  SELECT session_id,
    bool_or(event = 'completed') AS finished,
    (array_agg(screen ORDER BY created_at DESC, seq DESC) FILTER (WHERE event = 'screen'))[1] AS last_screen
  FROM public.onboarding_events GROUP BY session_id
), time_spent AS (
  SELECT name AS screen, round(avg(ms_on_screen) / 1000.0, 1) AS avg_seconds
  FROM public.onboarding_events WHERE event = 'screen_time' AND ms_on_screen IS NOT NULL GROUP BY name
)
SELECT s.screen,
  count(*) AS people_reached,
  count(*) FILTER (WHERE NOT se.finished AND se.last_screen = s.screen) AS left_here,
  t.avg_seconds AS avg_seconds_spent
FROM screens s
JOIN sessions se USING (session_id)
LEFT JOIN time_spent t ON t.screen = s.screen
GROUP BY s.screen, t.avg_seconds
ORDER BY people_reached DESC;
REVOKE ALL ON public.onboarding_funnel FROM anon, authenticated;
GRANT SELECT ON public.onboarding_funnel TO service_role;