CREATE OR REPLACE FUNCTION public.validate_task_quantity_goal() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE g jsonb;
BEGIN
 IF NEW.kind <> 'task' OR NEW.is_deleted OR NOT (NEW.payload ? 'goal') OR NEW.payload->'goal' = 'null'::jsonb THEN RETURN NEW; END IF;
 g := NEW.payload->'goal';
 IF jsonb_typeof(g) <> 'object' OR jsonb_typeof(g->'current') IS DISTINCT FROM 'number' OR jsonb_typeof(g->'target') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'Invalid task goal quantities'; END IF;
 IF (g->>'current')::numeric < 0 OR (g->>'target')::numeric <= 0 THEN RAISE EXCEPTION 'Invalid task goal quantities'; END IF;
 IF g ? 'unit' AND (jsonb_typeof(g->'unit') <> 'string' OR length(btrim(g->>'unit')) NOT BETWEEN 1 AND 40) THEN RAISE EXCEPTION 'Invalid task goal unit'; END IF;
 IF g ? 'period' AND g->>'period' <> 'daily' THEN RAISE EXCEPTION 'Invalid task goal period'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER validate_task_quantity_goal BEFORE INSERT OR UPDATE OF payload ON public.account_records FOR EACH ROW EXECUTE FUNCTION public.validate_task_quantity_goal();