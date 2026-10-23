CREATE TABLE public.task_history_entries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, task_id text NOT NULL, series_id text NOT NULL, event_id text NOT NULL, title text NOT NULL, occurrence_at timestamptz, recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(), performed_at text, quantity numeric NOT NULL DEFAULT 0, total numeric NOT NULL DEFAULT 0, target numeric, unit text, completed boolean NOT NULL DEFAULT false, UNIQUE(user_id,event_id)
);
GRANT SELECT ON public.task_history_entries TO authenticated;
GRANT ALL ON public.task_history_entries TO service_role;
ALTER TABLE public.task_history_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read task history" ON public.task_history_entries FOR SELECT TO authenticated USING (user_id=auth.uid());
CREATE INDEX task_history_series_idx ON public.task_history_entries(user_id,series_id,recorded_at DESC,id);
CREATE FUNCTION public.capture_task_history() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE e jsonb; before_payload jsonb := '{}'; old_amount numeric := 0; new_amount numeric := 0; became_complete boolean := false;
BEGIN
 IF NEW.kind <> 'task' OR NEW.is_deleted THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN before_payload:=OLD.payload; END IF;
 IF jsonb_typeof(NEW.payload->'historyPending')='array' THEN
 FOR e IN SELECT value FROM jsonb_array_elements(NEW.payload->'historyPending') LOOP
 IF e->>'id' IS NOT NULL AND jsonb_typeof(e->'quantity')='number' AND jsonb_typeof(e->'total')='number' THEN
 INSERT INTO public.task_history_entries(user_id,task_id,series_id,event_id,title,occurrence_at,performed_at,quantity,total,target,unit,completed)
 VALUES(NEW.user_id,NEW.client_id,COALESCE(NEW.payload->>'seriesId',NEW.client_id),e->>'id',COALESCE(e->>'title',NEW.payload->>'text',''),NULLIF(e->>'occurrenceAt','')::timestamptz,e->>'performedAt',(e->>'quantity')::numeric,(e->>'total')::numeric,NULLIF(e->>'target','')::numeric,e->>'unit',COALESCE((e->>'completed')::boolean,false)) ON CONFLICT(user_id,event_id) DO NOTHING;
 END IF; END LOOP;
 ELSE
 IF jsonb_typeof(before_payload#>'{goal,current}')='number' THEN old_amount:=(before_payload#>>'{goal,current}')::numeric; END IF;
 IF jsonb_typeof(NEW.payload#>'{goal,current}')='number' THEN new_amount:=(NEW.payload#>>'{goal,current}')::numeric; END IF;
 became_complete:=COALESCE((NEW.payload->>'completed')::boolean,false) AND NOT COALESCE((before_payload->>'completed')::boolean,false);
 IF new_amount>old_amount OR became_complete THEN
 INSERT INTO public.task_history_entries(user_id,task_id,series_id,event_id,title,occurrence_at,performed_at,quantity,total,target,unit,completed)
 VALUES(NEW.user_id,NEW.client_id,COALESCE(NEW.payload->>'seriesId',NEW.client_id),NEW.client_id||':v'||NEW.version,COALESCE(NEW.payload->>'text',''),NULLIF(NEW.payload->>'dueDate','')::timestamptz,NEW.payload->>'completedAt',CASE WHEN new_amount>old_amount THEN new_amount-old_amount WHEN became_complete AND NEW.payload->'goal' IS NULL THEN 1 ELSE 0 END,new_amount,NULLIF(NEW.payload#>>'{goal,target}','')::numeric,NEW.payload#>>'{goal,unit}',became_complete);
 END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER task_history_capture AFTER INSERT OR UPDATE ON public.account_records FOR EACH ROW EXECUTE FUNCTION public.capture_task_history();