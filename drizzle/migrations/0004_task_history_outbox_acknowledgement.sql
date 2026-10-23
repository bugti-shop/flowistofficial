CREATE FUNCTION public.clear_task_history_outbox() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN NEW.payload := NEW.payload - 'historyPending'; RETURN NEW; END $$;
CREATE TRIGGER zz_task_history_clear_outbox BEFORE INSERT OR UPDATE ON public.account_records FOR EACH ROW WHEN (NEW.kind='task') EXECUTE FUNCTION public.clear_task_history_outbox();
DROP TRIGGER task_history_capture ON public.account_records;
CREATE TRIGGER task_history_capture BEFORE INSERT OR UPDATE ON public.account_records FOR EACH ROW EXECUTE FUNCTION public.capture_task_history();