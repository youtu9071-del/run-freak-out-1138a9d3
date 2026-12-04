-- Server regression tests. Run after the reward function migration as owner.
-- Every fixture, balance change and notification is rolled back in a subtransaction.
DO $tests$
DECLARE
  users uuid[];
  duel uuid;
  scenario integer;
  baseline_a numeric;
  baseline_b numeric;
  expected_a numeric;
  expected_b numeric;
  expected_winner uuid;
  result public.challenge_invites%ROWTYPE;
  points jsonb;
  metrics record;
BEGIN
  SELECT array_agg(user_id) INTO users
  FROM (SELECT user_id FROM public.profiles ORDER BY user_id LIMIT 2) p;
  IF COALESCE(array_length(users, 1), 0) < 2 THEN
    RAISE EXCEPTION 'Reward regression tests require two existing profiles';
  END IF;

  -- Real GPS threshold: 6.2 km with 100 m fixes; 5 km occurs at 1650.5 s.
  -- The existing server rounds threshold seconds upward, so the result is 1651 s.
  SELECT jsonb_agg(jsonb_build_object(
    'lat', 0, 'lng', i * 0.1 / 6371 * 180 / pi(),
    'timestamp', 1000000 + i * 33010, 'accuracy', 5,
    'duelCounted', true) ORDER BY i) INTO points
  FROM generate_series(0, 62) i;
  SELECT * INTO metrics FROM public.duel_gps_result(points, 5, 6.2, 2047, 1000000);
  IF metrics.distance_km <> 5 OR metrics.duration_seconds <> 1651
     OR metrics.threshold_ms IS NULL THEN
    RAISE EXCEPTION 'Overshoot must retain 5 km and interpolated 1651 s';
  END IF;

  FOR scenario IN 1..7 LOOP
    BEGIN
      duel := gen_random_uuid();
      SELECT COALESCE(total_fp, 0) INTO baseline_a FROM public.profiles WHERE user_id = users[1] FOR UPDATE;
      SELECT COALESCE(total_fp, 0) INTO baseline_b FROM public.profiles WHERE user_id = users[2] FOR UPDATE;
      INSERT INTO public.challenge_invites(id, challenger_id, challenged_id, distance_km,
        status, stake_fp, coffre_amount, coffre_fee, accepted_at, duel_ends_at)
      VALUES (duel, users[1], users[2], 5, 'accepted', 5, 10, 1, now(), now() + interval '72 hours');
      INSERT INTO public.duel_participations(invite_id, user_id, distance_km,
        duration_seconds, completed, attempt_status, started_at, finished_at)
      VALUES
        (duel, users[1], CASE WHEN scenario = 2 THEN 4.99 ELSE metrics.distance_km END,
          metrics.duration_seconds, scenario <> 2, 'finished', now() - interval '35 minutes', now()),
        (duel, users[2], CASE WHEN scenario IN (3,4,5,7) THEN 5 ELSE 4.99 END,
          CASE WHEN scenario = 4 THEN 1600 WHEN scenario = 5 THEN metrics.duration_seconds ELSE 1800 END,
          scenario IN (3,4,5,7), CASE WHEN scenario IN (6,7) THEN 'in_progress' ELSE 'finished' END,
          now() - interval '35 minutes', CASE WHEN scenario IN (6,7) THEN NULL ELSE now() END);

      IF scenario IN (6,7) THEN
        PERFORM public.resolve_duel(duel, false);
        IF (SELECT status FROM public.challenge_invites WHERE id = duel) <> 'accepted'
          OR (SELECT total_fp FROM public.profiles WHERE user_id = users[1]) <> baseline_a
          OR (SELECT total_fp FROM public.profiles WHERE user_id = users[2]) <> baseline_b THEN
          RAISE EXCEPTION 'Started attempt must not settle early';
        END IF;
        IF scenario = 7 THEN
          -- Delayed completion, using the persisted normalized result.
          UPDATE public.duel_participations SET attempt_status = 'finished', finished_at = now()
          WHERE invite_id = duel AND user_id = users[2];
        ELSE
          UPDATE public.challenge_invites SET duel_ends_at = now() - interval '24 hours 1 second' WHERE id = duel;
        END IF;
      END IF;

      expected_winner := CASE WHEN scenario IN (2,5) THEN NULL
        WHEN scenario = 4 THEN users[2] ELSE users[1] END;
      expected_a := CASE WHEN scenario IN (2,5) THEN 5 WHEN scenario = 4 THEN 0 ELSE 10 END;
      expected_b := CASE WHEN scenario IN (2,5) THEN 5 WHEN scenario = 4 THEN 10 ELSE 0 END;

      IF scenario = 6 THEN
        PERFORM public.finalize_duel_auto(duel);
      ELSE
        PERFORM public.resolve_duel(duel, false);
      END IF;
      -- Repeated synchronization / expiration cannot pay twice.
      PERFORM public.resolve_duel(duel, false);
      PERFORM public.resolve_duel(duel, true);
      PERFORM public.finalize_duel_auto(duel);
      SELECT * INTO result FROM public.challenge_invites WHERE id = duel;
      IF result.status <> 'completed' OR result.winner_id IS DISTINCT FROM expected_winner
        OR result.winner_reward <> (CASE WHEN expected_winner IS NULL THEN 0 ELSE 10 END)
        OR result.stake_fp <> 5 OR result.coffre_amount <> 10 OR result.coffre_fee <> 1
        OR result.completed_at IS NULL THEN
        RAISE EXCEPTION 'Scenario %: settlement or historical amounts incorrect', scenario;
      END IF;
      IF (SELECT COALESCE(total_fp, 0) FROM public.profiles WHERE user_id = users[1]) <> baseline_a + expected_a
        OR (SELECT COALESCE(total_fp, 0) FROM public.profiles WHERE user_id = users[2]) <> baseline_b + expected_b THEN
        RAISE EXCEPTION 'Scenario %: payout/refund missing or duplicated', scenario;
      END IF;
      IF (SELECT count(*) FROM public.notifications WHERE related_id = duel AND type IN ('duel_tie','duel_won','duel_lost')) <> 2 THEN
        RAISE EXCEPTION 'Scenario %: duplicate or missing existing notifications', scenario;
      END IF;
      RAISE EXCEPTION USING ERRCODE = 'PZ001', MESSAGE = 'rollback successful fixture';
    EXCEPTION WHEN SQLSTATE 'PZ001' THEN
      NULL;
    END;
  END LOOP;

  -- The legacy service-only entry point must distribute the same entire pot.
  BEGIN
    duel := gen_random_uuid();
    SELECT COALESCE(total_fp,0) INTO baseline_a FROM public.profiles WHERE user_id = users[1] FOR UPDATE;
    INSERT INTO public.challenge_invites(id,challenger_id,challenged_id,status,stake_fp,coffre_amount,coffre_fee)
    VALUES(duel,users[1],users[2],'accepted',5,10,1);
    PERFORM public.finalize_duel(duel,users[1]);
    BEGIN
      PERFORM public.finalize_duel(duel,users[1]);
      RAISE EXCEPTION 'Legacy settlement must reject a repeated completion';
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM <> 'Défi non actif' THEN RAISE; END IF;
    END;
    IF (SELECT total_fp FROM public.profiles WHERE user_id=users[1]) <> baseline_a+10
      OR (SELECT winner_reward FROM public.challenge_invites WHERE id=duel) <> 10
      OR (SELECT count(*) FROM public.notifications WHERE related_id=duel AND type='duel_won') <> 1 THEN
      RAISE EXCEPTION 'Legacy settlement must pay the whole pot once';
    END IF;
    RAISE EXCEPTION USING ERRCODE='PZ001', MESSAGE='rollback successful fixture';
  EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
  END;
END $tests$;