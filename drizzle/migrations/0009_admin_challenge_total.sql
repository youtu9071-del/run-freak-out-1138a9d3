CREATE OR REPLACE FUNCTION public.admin_challenge_count()
RETURNS bigint
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Accès administrateur requis' USING ERRCODE = '42501';
  END IF;
  RETURN (SELECT count(*) FROM public.challenges) + (SELECT count(*) FROM public.challenge_invites);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_challenge_count() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_challenge_count() TO authenticated;
COMMENT ON FUNCTION public.admin_challenge_count() IS 'Admin-only exact combined count of team challenges and 1V1 invites; does not expose challenge rows.';