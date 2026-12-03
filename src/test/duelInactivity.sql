-- Run as database owner. All fixture writes are rolled back, including FP and notifications.
DO $tests$
DECLARE
  users uuid[];
  duel uuid;
  scenario integer;
  before_a numeric;
  before_b numeric;
  expected_a numeric;
  expected_b numeric;
  expected_winner uuid;
  result public.challenge_invites%ROWTYPE;
BEGIN
  SELECT array_agg(user_id) INTO users FROM (SELECT user_id FROM public.profiles ORDER BY user_id LIMIT 2) p;
  IF COALESCE(array_length(users,1),0)<2 THEN RAISE EXCEPTION 'Two profiles required'; END IF;
  FOR scenario IN 1..4 LOOP
    BEGIN
      duel:=gen_random_uuid();
      SELECT COALESCE(total_fp,0) INTO before_a FROM public.profiles WHERE user_id=users[1] FOR UPDATE;
      SELECT COALESCE(total_fp,0) INTO before_b FROM public.profiles WHERE user_id=users[2] FOR UPDATE;
      INSERT INTO public.challenge_invites(id,challenger_id,challenged_id,status,distance_km,stake_fp,coffre_amount,coffre_fee,accepted_at,duel_ends_at)
      VALUES(duel,users[1],users[2],'accepted',5,5,10,1,now()-interval '71 hours',now()+interval '1 hour');
      -- The inactive opponent has no participation row, not an in-progress attempt.
      IF scenario IN(1,2,4) THEN
        INSERT INTO public.duel_participations(invite_id,user_id,distance_km,duration_seconds,completed,attempt_status,started_at,finished_at)
        VALUES(duel,CASE WHEN scenario=4 THEN users[2] ELSE users[1] END,
          CASE WHEN scenario=2 THEN 4.99 ELSE 5 END,1650,scenario<>2,'finished',now()-interval '2 hours',now()-interval '1 hour');
      END IF;
      PERFORM public.finalize_duel_auto(duel);
      IF (SELECT status FROM public.challenge_invites WHERE id=duel)<>'accepted'
        OR (SELECT total_fp FROM public.profiles WHERE user_id=users[1])<>before_a
        OR (SELECT total_fp FROM public.profiles WHERE user_id=users[2])<>before_b THEN
        RAISE EXCEPTION 'Inactive participant must not lose before the deadline';
      END IF;
      UPDATE public.challenge_invites SET duel_ends_at=now()-interval '1 second' WHERE id=duel;
      PERFORM public.finalize_duel_auto(duel);
      PERFORM public.finalize_duel_auto(duel);
      PERFORM public.resolve_duel(duel,true);
      expected_winner:=CASE WHEN scenario=1 THEN users[1] WHEN scenario=4 THEN users[2] ELSE NULL END;
      expected_a:=CASE WHEN scenario=1 THEN 10 WHEN scenario=4 THEN 0 ELSE 5 END;
      expected_b:=CASE WHEN scenario=4 THEN 10 WHEN scenario=1 THEN 0 ELSE 5 END;
      SELECT * INTO result FROM public.challenge_invites WHERE id=duel;
      IF result.status<>'completed' OR result.winner_id IS DISTINCT FROM expected_winner
        OR result.winner_reward<>(CASE WHEN expected_winner IS NULL THEN 0 ELSE 10 END)
        OR result.stake_fp<>5 OR result.coffre_amount<>10 OR result.completed_at IS NULL THEN
        RAISE EXCEPTION 'Inactivity scenario %: wrong settlement',scenario;
      END IF;
      IF (SELECT COALESCE(total_fp,0) FROM public.profiles WHERE user_id=users[1])<>before_a+expected_a
        OR (SELECT COALESCE(total_fp,0) FROM public.profiles WHERE user_id=users[2])<>before_b+expected_b THEN
        RAISE EXCEPTION 'Inactivity scenario %: wrong or duplicated payout/refund',scenario;
      END IF;
      IF (SELECT count(*) FROM public.notifications WHERE related_id=duel AND type IN('duel_tie','duel_won','duel_lost'))<>2 THEN
        RAISE EXCEPTION 'Inactivity scenario %: duplicated notifications',scenario;
      END IF;
      RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='rollback successful fixture';
    EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
    END;
  END LOOP;
END $tests$;