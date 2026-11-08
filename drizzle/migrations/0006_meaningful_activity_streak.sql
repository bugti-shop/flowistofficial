CREATE OR REPLACE FUNCTION public.record_app_activity(p_source text DEFAULT 'focus', p_timezone text DEFAULT 'UTC') RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 u uuid := auth.uid(); r public.account_records%ROWTYPE; d jsonb; zone text; today date; last_day date; n integer; best integer; hist jsonb; marks jsonb; incremented boolean := false;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
 IF p_source NOT IN ('focus','mutation') THEN RAISE EXCEPTION 'invalid activity'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text || ':activity', 0));
 SELECT * INTO r FROM public.account_records WHERE user_id=u AND kind='setting' AND client_id='flowist_activity_streak' FOR UPDATE;
 IF FOUND THEN d := r.payload->'value'; zone := COALESCE(d->>'timezone','UTC');
 ELSE
  SELECT payload->'value' INTO d FROM public.account_records WHERE user_id=u AND kind='setting' AND client_id='flowist_task_streak' AND NOT is_deleted;
  d := COALESCE(d, '{"currentStreak":0,"longestStreak":0,"lastCompletionDate":null,"lastCompletionTime":null,"streakFreezes":0,"totalCompletions":0,"milestones":[],"weekHistory":{},"dailyTaskCount":0,"lastTaskCountDate":null,"freezesEarnedToday":false,"gracePeriodUsed":false}'::jsonb);
  zone := CASE WHEN EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=p_timezone) THEN p_timezone ELSE 'UTC' END;
 END IF;
 today := (clock_timestamp() AT TIME ZONE zone)::date;
 last_day := NULLIF(d->>'lastCompletionDate','')::date;
 hist := COALESCE(d->'weekHistory','{}'::jsonb);
 n := COALESCE((d->>'currentStreak')::integer,0);
 best := COALESCE((d->>'longestStreak')::integer,0);
 marks := COALESCE(d->'milestones','[]'::jsonb);
 IF last_day IS NULL OR last_day < today THEN
  n := CASE WHEN last_day=today-1 THEN n+1 ELSE 1 END;
  best := greatest(best,n);
  incremented := true;
  IF n IN (3,7,14,30,60,100,365) AND NOT marks @> jsonb_build_array(n) THEN marks := marks || jsonb_build_array(n); END IF;
  hist := hist || jsonb_build_object(today::text,true);
  d := d || jsonb_build_object('currentStreak',n,'longestStreak',best,'lastCompletionDate',today::text,'lastCompletionTime',clock_timestamp(),'weekHistory',hist,'milestones',marks,'timezone',zone,'gracePeriodUsed',false);
  INSERT INTO public.account_records(user_id,kind,client_id,payload) VALUES(u,'setting','flowist_activity_streak',jsonb_build_object('value',d))
  ON CONFLICT(user_id,kind,client_id) DO UPDATE SET payload=excluded.payload, version=account_records.version+1, updated_at=clock_timestamp();
 ELSIF r.id IS NULL THEN
  d := d || jsonb_build_object('timezone',zone);
  INSERT INTO public.account_records(user_id,kind,client_id,payload) VALUES(u,'setting','flowist_activity_streak',jsonb_build_object('value',d)) ON CONFLICT DO NOTHING;
 END IF;
 RETURN jsonb_build_object('data',d,'streakIncremented',incremented,'today',today::text);
END $$;
REVOKE ALL ON FUNCTION public.record_app_activity(text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_app_activity(text,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.capture_app_activity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE before_payload jsonb; after_payload jsonb; ignored text[] := ARRAY['id','createdAt','updatedAt','modifiedAt','lastModified','historyPending','currentStreak','bestStreak'];
BEGIN
 IF auth.uid() IS NULL OR NEW.user_id IS DISTINCT FROM auth.uid() OR current_setting('flowist.activity_import',true)='true' THEN RETURN NEW; END IF;
 IF NEW.kind NOT IN ('note','task','habit') AND NOT (NEW.kind='setting' AND NEW.client_id IN ('theme','accentTheme','folders','todoFolders','todoSections','__habitSections','__tags','haptic_intensity','flowist_language')) THEN RETURN NEW; END IF;
 after_payload := NEW.payload - ignored;
 IF TG_OP='UPDATE' THEN
  before_payload := OLD.payload - ignored;
  IF before_payload=after_payload AND OLD.is_deleted=NEW.is_deleted THEN RETURN NEW; END IF;
 END IF;
 PERFORM public.record_app_activity('mutation',COALESCE(current_setting('flowist.activity_timezone',true),'UTC'));
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.capture_app_activity() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER capture_meaningful_app_activity AFTER INSERT OR UPDATE ON public.account_records FOR EACH ROW EXECUTE FUNCTION public.capture_app_activity();

DO $migration$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.account_write(jsonb)'::regprocedure) INTO definition;
 IF position('flowist.activity_import' in definition)=0 THEN
  definition := replace(definition, 'v_base := NULLIF(v_item->>''base_version'', '''')::integer;', 'v_base := NULLIF(v_item->>''base_version'', '''')::integer;
    PERFORM set_config(''flowist.activity_import'', v_import::text, true);
    PERFORM set_config(''flowist.activity_timezone'', COALESCE(v_item->>''activity_timezone'',''UTC''), true);');
  EXECUTE definition;
 END IF;
END $migration$;