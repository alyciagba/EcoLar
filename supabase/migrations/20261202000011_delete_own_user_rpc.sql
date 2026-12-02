-- ============================================================================
-- Migration 011: Secure self-service account deletion RPC (delete_own_user)
-- Allows an authenticated user to permanently delete exclusively their own
-- account (auth.uid()) and all associated database records via CASCADE.
-- Storage files (user-avatars & diary-photos) are removed via Storage API
-- before invoking this RPC.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.delete_own_user()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado.' USING ERRCODE = '42501';
  END IF;

  -- Clear active project pointer first to avoid any circular reference issues
  UPDATE public.profiles
  SET active_project_id = NULL
  WHERE id = v_uid;

  -- Explicitly remove all user projects (ON DELETE CASCADE cleans stages,
  -- plans, proposals, tasks, diary_entries, expenses, improvements, alerts, logs)
  DELETE FROM public.projects
  WHERE user_id = v_uid;

  -- Remove user profile
  DELETE FROM public.profiles
  WHERE id = v_uid;

  -- Permanently remove the Auth account (cascades auth.sessions, auth.identities, etc.)
  DELETE FROM auth.users
  WHERE id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Conta de usuário não encontrada.' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_own_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_own_user() FROM anon;
GRANT EXECUTE ON FUNCTION public.delete_own_user() TO authenticated;
