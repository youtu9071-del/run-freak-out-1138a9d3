DROP POLICY "Profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Completed profiles are publicly viewable"
ON public.profiles FOR SELECT
TO anon, authenticated
USING (onboarding_completed IS TRUE);
CREATE POLICY "Users can view their own profile"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all profiles"
ON public.profiles FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY "Teams are viewable by everyone" ON public.teams;
CREATE POLICY "Team participants can view their teams"
ON public.teams FOR SELECT
TO authenticated
USING (
  creator_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.team_members tm
    WHERE tm.team_id = teams.id AND tm.user_id = auth.uid()
  )
  OR public.has_role(auth.uid(), 'admin')
);
CREATE POLICY "Open teams are discoverable"
ON public.teams FOR SELECT
TO authenticated
USING (status = 'waiting' AND expires_at > now());

DROP POLICY "Events viewable by everyone" ON public.events;
CREATE POLICY "Published and joined events are viewable"
ON public.events FOR SELECT
TO anon, authenticated
USING (
  status IN ('active', 'completed')
  OR EXISTS (
    SELECT 1 FROM public.event_participants ep
    WHERE ep.event_id = events.id AND ep.user_id = auth.uid()
  )
);
CREATE POLICY "Admins can view all events"
ON public.events FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY "Leaderboard history readable" ON public.leaderboard_positions;
CREATE POLICY "Users can view their own leaderboard history"
ON public.leaderboard_positions FOR SELECT
TO authenticated
USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

DROP POLICY "Challenges viewable by all authenticated" ON public.challenges;
CREATE POLICY "Challenge participants can view their challenges"
ON public.challenges FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
  OR auth.uid() = ANY(COALESCE(team_a_members, '{}'::uuid[]))
  OR auth.uid() = ANY(COALESCE(team_b_members, '{}'::uuid[]))
  OR (
    status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.team_members tm
      WHERE tm.user_id = auth.uid()
        AND tm.status = 'accepted'
        AND tm.team_id IN (challenges.team_a_id, challenges.team_b_id)
    )
  )
);

DROP POLICY "Anyone can view followers" ON public.followers;
CREATE POLICY "Users can view their own follow relationships"
ON public.followers FOR SELECT
TO authenticated
USING (follower_id = auth.uid() OR following_id = auth.uid());
CREATE POLICY "Admins can view all follow relationships"
ON public.followers FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

DROP POLICY "Public read settings" ON public.app_settings;
CREATE POLICY "Public referral setting is viewable"
ON public.app_settings FOR SELECT
TO anon, authenticated
USING (key = 'referral');
CREATE POLICY "Admins can view all settings"
ON public.app_settings FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.get_follow_counts(p_user_id uuid)
RETURNS TABLE(follower_count integer, following_count integer, is_following boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    (SELECT count(*)::integer FROM public.followers f WHERE f.following_id = p_user_id),
    (SELECT count(*)::integer FROM public.followers f WHERE f.follower_id = p_user_id),
    EXISTS (
      SELECT 1 FROM public.followers f
      WHERE f.follower_id = auth.uid() AND f.following_id = p_user_id
    )
  WHERE auth.uid() IS NOT NULL AND p_user_id IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION public.get_follow_counts(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_follow_counts(uuid) TO authenticated, service_role;