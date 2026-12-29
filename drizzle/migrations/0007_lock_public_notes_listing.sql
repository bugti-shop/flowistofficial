DROP POLICY IF EXISTS "Anyone can read published notes" ON public.public_notes;

CREATE POLICY "Owners can read their published notes"
  ON public.public_notes
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

REVOKE SELECT ON public.public_notes FROM anon;

CREATE OR REPLACE FUNCTION public.get_public_note(p_slug text)
RETURNS TABLE(
  id uuid,
  slug text,
  title text,
  content text,
  cover_image text,
  view_count integer,
  published_at timestamptz,
  updated_at timestamptz,
  last_viewed_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT n.id, n.slug, n.title, n.content, n.cover_image, n.view_count,
         n.published_at, n.updated_at, n.last_viewed_at
    FROM public.public_notes n
   WHERE p_slug IS NOT NULL AND n.slug = p_slug
   LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_note(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_note(text) TO anon, authenticated;