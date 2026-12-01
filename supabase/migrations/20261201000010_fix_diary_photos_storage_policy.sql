-- ============================================================================
-- Migration 010: Fix unqualified `name` reference in diary-photos Storage policies
-- Inside EXISTS (... FROM public.projects p ...), unqualified `name` resolved to
-- p.name instead of storage.objects.name. Explicitly qualify `objects.name`.
-- ============================================================================

ALTER POLICY diary_photos_insert_own ON storage.objects
  WITH CHECK (
    bucket_id = 'diary-photos'
    AND (storage.foldername(objects.name))[1] = (SELECT auth.uid())::text
    AND EXISTS (
      SELECT 1
      FROM public.projects p
      WHERE p.id::text = (storage.foldername(objects.name))[2]
        AND p.user_id = (SELECT auth.uid())
    )
  );

ALTER POLICY diary_photos_update_own ON storage.objects
  USING (
    bucket_id = 'diary-photos'
    AND (storage.foldername(objects.name))[1] = (SELECT auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'diary-photos'
    AND (storage.foldername(objects.name))[1] = (SELECT auth.uid())::text
    AND EXISTS (
      SELECT 1
      FROM public.projects p
      WHERE p.id::text = (storage.foldername(objects.name))[2]
        AND p.user_id = (SELECT auth.uid())
    )
  );
