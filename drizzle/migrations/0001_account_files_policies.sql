CREATE POLICY "Own account files read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'account-files' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Own account files insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'account-files' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Own account files update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'account-files' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Own account files delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'account-files' AND (storage.foldername(name))[1] = auth.uid()::text);