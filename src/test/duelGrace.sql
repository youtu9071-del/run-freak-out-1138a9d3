-- Run as owner. Real RPCs and activity triggers; every fixture is rolled back.
DO $tests$
DECLARE users uuid[]; duel uuid; activity uuid; scenario integer; start_time timestamptz;
 before_a numeric; before_b numeric; points jsonb; payload jsonb; result record;
BEGIN
 SELECT array_agg(user_id) INTO users FROM (SELECT user_id FROM public.profiles ORDER BY user_id LIMIT 2) p;
 IF COALESCE(array_length(users,1),0)<2 THEN RAISE EXCEPTION 'Two profiles required'; END IF;
 FOR scenario IN 1..6 LOOP
  BEGIN
   duel:=gen_random_uuid(); activity:=gen_random_uuid();
   start_time:=now()-CASE WHEN scenario IN(2,5,6) THEN interval '26 hours' ELSE interval '2 hours' END;
   SELECT COALESCE(total_fp,0) INTO before_a FROM public.profiles WHERE user_id=users[1] FOR UPDATE;
   SELECT COALESCE(total_fp,0) INTO before_b FROM public.profiles WHERE user_id=users[2] FOR UPDATE;
   INSERT INTO public.challenge_invites(id,challenger_id,challenged_id,distance_km,status,stake_fp,coffre_amount,coffre_fee,duel_ends_at)
   VALUES(duel,users[1],users[2],5,'accepted',5,10,1,start_time+interval '1 hour');
   IF scenario<>3 THEN
    INSERT INTO public.duel_participations(invite_id,user_id,distance_km,duration_seconds,completed,attempt_status,started_at,finished_at)
    VALUES(duel,users[1],CASE WHEN scenario=6 THEN 4.99 ELSE 5 END,1800,scenario<>6,'finished',start_time,start_time+interval '30 minutes'),
     (duel,users[2],0,0,false,'in_progress',start_time,NULL);
   END IF;
   IF scenario IN(1,4) THEN
    PERFORM public.finalize_duel_auto(duel); PERFORM public.resolve_duel(duel,true);
    IF (SELECT status FROM public.challenge_invites WHERE id=duel)<>'accepted'
      OR (SELECT total_fp FROM public.profiles WHERE user_id=users[1])<>before_a THEN
     RAISE EXCEPTION 'Open attempt must be protected during 24h grace';
    END IF;
   END IF;
   PERFORM set_config('request.jwt.claim.sub',users[2]::text,true);
   BEGIN
    PERFORM public.start_duel_attempt(duel);
    RAISE EXCEPTION 'A new attempt must not start after 72h';
   EXCEPTION WHEN raise_exception THEN
    IF SQLERRM<>'Défi expiré' THEN RAISE; END IF;
   END;
   IF scenario IN(4,5) THEN
    SELECT jsonb_agg(jsonb_build_object('lat',0,'lng',i*0.05/6371*180/pi(),
      'timestamp',extract(epoch FROM start_time)*1000+i*16505,'accuracy',5,'duelCounted',true) ORDER BY i)
    INTO points FROM generate_series(0,124) i;
    payload:=jsonb_build_object('distance_km',6.2,'duration_seconds',2047,'steps',7750,
      'gps_version',2,'gps_points',points,'integrity_status','clean','fp_from_km',3.1,'total_fp',3.1,
      'started_at',start_time,'created_at',start_time+interval '2047 seconds');
    PERFORM public.finalize_duel_activity(duel,activity,extract(epoch FROM start_time)*1000,payload);
    PERFORM public.finalize_duel_activity(duel,activity,extract(epoch FROM start_time)*1000,payload);
    IF (SELECT count(*) FROM public.user_activities WHERE id=activity)<>1
     OR abs((SELECT distance_km FROM public.user_activities WHERE id=activity)-6.2)>0.00001
     OR (SELECT duration_seconds FROM public.user_activities WHERE id=activity)<>2047
     OR (SELECT distance_km FROM public.duel_participations WHERE invite_id=duel AND user_id=users[2])<>5
     OR (SELECT duration_seconds FROM public.duel_participations WHERE invite_id=duel AND user_id=users[2])<>1651
     OR (SELECT settlement_eligible FROM public.duel_participations WHERE invite_id=duel AND user_id=users[2])<>(scenario=4) THEN
      RAISE EXCEPTION 'Delayed activity, threshold or financial eligibility incorrect in scenario %',scenario;
    END IF;
   END IF;
   IF scenario<>1 THEN
    PERFORM public.finalize_duel_auto(duel); PERFORM public.finalize_duel_auto(duel);
    SELECT status,winner_id,winner_reward INTO result FROM public.challenge_invites WHERE id=duel;
    IF result.status<>'completed' OR result.winner_id IS DISTINCT FROM
      (CASE WHEN scenario IN(3,6) THEN NULL WHEN scenario=4 THEN users[2] ELSE users[1] END)
      OR result.winner_reward<>(CASE WHEN scenario IN(3,6) THEN 0 ELSE 10 END) THEN
     RAISE EXCEPTION 'Wrong settlement in scenario %',scenario;
    END IF;
    IF (SELECT total_fp FROM public.profiles WHERE user_id=users[1])<>
       before_a+(CASE WHEN scenario IN(3,6) THEN 5 WHEN scenario=4 THEN 0 ELSE 10 END)
     OR abs((SELECT total_fp FROM public.profiles WHERE user_id=users[2])-
       (before_b+(CASE WHEN scenario IN(3,6) THEN 5 WHEN scenario=4 THEN 13.1 WHEN scenario=5 THEN 3.1 ELSE 0 END)))>0.00001 THEN
     RAISE EXCEPTION 'Missing/duplicate FP or changed full-run FP in scenario %',scenario;
    END IF;
    IF (SELECT count(*) FROM public.notifications WHERE related_id=duel AND type IN('duel_won','duel_lost','duel_tie'))<>2 THEN
     RAISE EXCEPTION 'Repeated settlement notifications in scenario %',scenario;
    END IF;
   END IF;
   RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='rollback successful fixture';
  EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
  END;
 END LOOP;
END $tests$;

-- Boundary: 23h59 after participation deadline still waits; 24h + 1s settles once.
DO $boundary$
DECLARE u uuid[]; d uuid:=gen_random_uuid(); balance numeric;
BEGIN
 BEGIN
  SELECT array_agg(user_id) INTO u FROM(SELECT user_id FROM public.profiles ORDER BY user_id LIMIT 2)p;
  SELECT COALESCE(total_fp,0) INTO balance FROM public.profiles WHERE user_id=u[1] FOR UPDATE;
  INSERT INTO public.challenge_invites(id,challenger_id,challenged_id,distance_km,status,stake_fp,coffre_amount,duel_ends_at)
  VALUES(d,u[1],u[2],5,'accepted',5,10,now()-interval '23 hours 59 minutes');
  INSERT INTO public.duel_participations(invite_id,user_id,distance_km,duration_seconds,completed,attempt_status,started_at)
  VALUES(d,u[1],5,1651,true,'finished',now()-interval '26 hours'),
        (d,u[2],0,0,false,'in_progress',now()-interval '26 hours');
  PERFORM public.resolve_duel(d,true);
  IF (SELECT status FROM public.challenge_invites WHERE id=d)<>'accepted'
    OR (SELECT total_fp FROM public.profiles WHERE user_id=u[1])<>balance THEN
    RAISE EXCEPTION '24h grace shortened or force bypassed the reception deadline';
  END IF;
  UPDATE public.challenge_invites SET duel_ends_at=now()-interval '24 hours 1 second' WHERE id=d;
  PERFORM public.finalize_duel_auto(d); PERFORM public.finalize_duel_auto(d);
  IF (SELECT status FROM public.challenge_invites WHERE id=d)<>'completed'
    OR (SELECT winner_id FROM public.challenge_invites WHERE id=d)<>u[1]
    OR (SELECT total_fp FROM public.profiles WHERE user_id=u[1])<>balance+10 THEN
    RAISE EXCEPTION '24h grace did not expire or payout was duplicated';
  END IF;
  RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='rollback successful fixture';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
END $boundary$;