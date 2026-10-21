CREATE TABLE public.account_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL,
  client_id text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  content_hash text,
  version integer NOT NULL DEFAULT 1,
  is_deleted boolean NOT NULL DEFAULT false,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (user_id, kind, client_id)
);
CREATE INDEX account_records_user_updated_idx ON public.account_records (user_id, updated_at);
CREATE INDEX account_records_hash_idx ON public.account_records (user_id, kind, content_hash) WHERE NOT is_deleted;
GRANT SELECT ON public.account_records TO authenticated;
GRANT ALL ON public.account_records TO service_role;
ALTER TABLE public.account_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their records" ON public.account_records FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.habit_completions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  habit_client_id text NOT NULL,
  completed_on date NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (user_id, habit_client_id, completed_on)
);
GRANT SELECT ON public.habit_completions TO authenticated;
GRANT ALL ON public.habit_completions TO service_role;
ALTER TABLE public.habit_completions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their completions" ON public.habit_completions FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.account_device_imports (
  user_id uuid NOT NULL,
  device_id text NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, device_id)
);
GRANT SELECT ON public.account_device_imports TO authenticated;
GRANT ALL ON public.account_device_imports TO service_role;
ALTER TABLE public.account_device_imports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their imports" ON public.account_device_imports FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.account_write(p_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_kind text; v_cid text; v_payload jsonb; v_deleted boolean; v_merge boolean; v_import boolean;
  v_base integer; v_hash text;
  r public.account_records%ROWTYPE;
  v_out jsonb := '[]'::jsonb;
  v_c jsonb; v_comp jsonb;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) > 200 THEN
    RAISE EXCEPTION 'invalid batch';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_kind := v_item->>'kind';
    v_cid := v_item->>'client_id';
    v_payload := COALESCE(v_item->'payload', '{}'::jsonb);
    v_deleted := COALESCE((v_item->>'deleted')::boolean, false);
    v_merge := COALESCE((v_item->>'merge')::boolean, false);
    v_import := COALESCE((v_item->>'import')::boolean, false);
    v_base := NULLIF(v_item->>'base_version', '')::integer;

    IF v_kind NOT IN ('note','task','habit','setting') OR v_cid IS NULL
       OR length(v_cid) = 0 OR length(v_cid) > 200
       OR jsonb_typeof(v_payload) <> 'object'
       OR pg_column_size(v_payload) > 8000000 THEN
      v_out := v_out || jsonb_build_object('kind', v_kind, 'client_id', v_cid, 'status', 'invalid');
      CONTINUE;
    END IF;

    -- One completion per habit per date: dedupe inside the payload.
    IF v_kind = 'habit' AND jsonb_typeof(v_payload->'completions') = 'array' THEN
      SELECT COALESCE(jsonb_agg(c ORDER BY c->>'date'), '[]'::jsonb) INTO v_comp FROM (
        SELECT DISTINCT ON (x->>'date') x AS c
        FROM jsonb_array_elements(v_payload->'completions') WITH ORDINALITY AS t(x, n)
        WHERE x ? 'date'
        ORDER BY x->>'date', n DESC
      ) s;
      v_payload := jsonb_set(v_payload, '{completions}', v_comp);
    END IF;

    v_hash := md5((v_payload - 'id' - 'createdAt' - 'updatedAt' - 'modifiedAt')::text);

    SELECT * INTO r FROM public.account_records
      WHERE user_id = v_uid AND kind = v_kind AND client_id = v_cid FOR UPDATE;

    IF NOT FOUND THEN
      IF v_import AND v_kind <> 'setting' AND EXISTS (
        SELECT 1 FROM public.account_records
        WHERE user_id = v_uid AND kind = v_kind AND content_hash = v_hash AND NOT is_deleted
      ) THEN
        v_out := v_out || jsonb_build_object('kind', v_kind, 'client_id', v_cid, 'status', 'duplicate');
        CONTINUE;
      END IF;
      INSERT INTO public.account_records (user_id, kind, client_id, payload, content_hash, is_deleted, deleted_at)
      VALUES (v_uid, v_kind, v_cid, CASE WHEN v_deleted THEN '{}'::jsonb ELSE v_payload END, v_hash,
              v_deleted, CASE WHEN v_deleted THEN clock_timestamp() END)
      RETURNING * INTO r;
      v_out := v_out || jsonb_build_object('kind', v_kind, 'client_id', v_cid, 'status', 'ok',
        'version', r.version, 'updated_at', r.updated_at);
    ELSIF v_import OR (r.is_deleted AND NOT v_deleted)
          OR (NOT v_merge AND (v_base IS NULL OR v_base <> r.version))
          OR (v_merge AND v_base IS NOT NULL AND v_base <> r.version) THEN
      v_out := v_out || jsonb_build_object('kind', v_kind, 'client_id', v_cid,
        'status', CASE WHEN v_import THEN 'exists' ELSE 'conflict' END,
        'version', r.version, 'updated_at', r.updated_at, 'is_deleted', r.is_deleted,
        'payload', r.payload);
      CONTINUE;
    ELSE
      UPDATE public.account_records SET
        payload = CASE WHEN v_deleted THEN '{}'::jsonb WHEN v_merge THEN r.payload || v_payload ELSE v_payload END,
        content_hash = CASE WHEN v_merge THEN md5(((r.payload || v_payload) - 'id' - 'createdAt' - 'updatedAt' - 'modifiedAt')::text) ELSE v_hash END,
        is_deleted = v_deleted,
        deleted_at = CASE WHEN v_deleted THEN clock_timestamp() ELSE NULL END,
        version = r.version + 1,
        updated_at = clock_timestamp()
      WHERE id = r.id RETURNING * INTO r;
      v_out := v_out || jsonb_build_object('kind', v_kind, 'client_id', v_cid, 'status', 'ok',
        'version', r.version, 'updated_at', r.updated_at);
    END IF;

    IF v_kind = 'habit' THEN
      IF r.is_deleted THEN
        DELETE FROM public.habit_completions WHERE user_id = v_uid AND habit_client_id = v_cid;
      ELSIF jsonb_typeof(r.payload->'completions') = 'array' THEN
        DELETE FROM public.habit_completions h WHERE h.user_id = v_uid AND h.habit_client_id = v_cid
          AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(r.payload->'completions') c
                          WHERE (c->>'date') = h.completed_on::text);
        FOR v_c IN SELECT * FROM jsonb_array_elements(r.payload->'completions') LOOP
          BEGIN
            INSERT INTO public.habit_completions (user_id, habit_client_id, completed_on, data)
            VALUES (v_uid, v_cid, (v_c->>'date')::date, v_c)
            ON CONFLICT (user_id, habit_client_id, completed_on)
            DO UPDATE SET data = EXCLUDED.data, updated_at = clock_timestamp();
          EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN NULL;
          END;
        END LOOP;
      END IF;
    END IF;
  END LOOP;
  RETURN v_out;
END;
$$;

CREATE OR REPLACE FUNCTION public.account_mark_device_imported(p_device_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'auth required'; END IF;
  INSERT INTO public.account_device_imports (user_id, device_id)
  VALUES (auth.uid(), left(p_device_id, 200))
  ON CONFLICT DO NOTHING;
  RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION public.account_write(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.account_mark_device_imported(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.account_write(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.account_mark_device_imported(text) TO authenticated;