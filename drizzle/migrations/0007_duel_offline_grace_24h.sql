ALTER TABLE public.user_activities ADD COLUMN IF NOT EXISTS duel_received_at timestamptz;
ALTER TABLE public.duel_participations ADD COLUMN IF NOT EXISTS settlement_eligible boolean NOT NULL DEFAULT true;
COMMENT ON COLUMN public.user_activities.duel_received_at IS 'Server receipt timestamp for explicitly linked 1V1 runs; independent of actual run dates.';
COMMENT ON COLUMN public.duel_participations.settlement_eligible IS 'False for runs received after the 24h offline reception deadline or after final financial settlement; full run statistics are preserved.';
CREATE OR REPLACE FUNCTION public.stamp_duel_activity_receipt() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.duel_invite_id IS NOT NULL THEN NEW.duel_received_at:=clock_timestamp(); ELSE NEW.duel_received_at:=NULL; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.stamp_duel_activity_receipt() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER stamp_duel_activity_receipt BEFORE INSERT ON public.user_activities FOR EACH ROW EXECUTE FUNCTION public.stamp_duel_activity_receipt();
DO $patch$
DECLARE source text; updated text;
BEGIN
 source:=pg_get_functiondef('public.resolve_duel(uuid,boolean)'::regprocedure);
 updated:=replace(source,'IF NOT p_force AND NOT (a_done AND b_done) THEN RETURN; END IF;',
 $replacement$IF NOT (a_done AND b_done) THEN
   IF v.duel_ends_at IS NULL OR clock_timestamp() < v.duel_ends_at THEN RETURN; END IF;
   IF clock_timestamp() <= v.duel_ends_at + interval '24 hours' AND EXISTS (
     SELECT 1 FROM public.duel_participations dp WHERE dp.invite_id=p_invite_id
      AND dp.user_id IN(v.challenger_id,v.challenged_id) AND dp.attempt_status='in_progress'
      AND dp.started_at IS NOT NULL AND dp.started_at<=v.duel_ends_at
   ) THEN RETURN; END IF;
 END IF;$replacement$);
 IF updated=source THEN RAISE EXCEPTION 'Unexpected resolve_duel timing source'; END IF;
 updated:=replace(updated,'a_ok := a_done AND (','a_ok := a_done AND COALESCE(a.settlement_eligible,true) AND (');
 updated:=replace(updated,'b_ok := b_done AND (','b_ok := b_done AND COALESCE(b.settlement_eligible,true) AND (');
 EXECUTE updated;
 source:=pg_get_functiondef('public.recover_duel_attempt(uuid,uuid)'::regprocedure);
 updated:=replace(source,'UPDATE public.duel_participations SET distance_km=metrics.distance_km,',
 $replacement$UPDATE public.duel_participations SET settlement_eligible=(v.status::text='accepted' AND (v.duel_ends_at IS NULL OR COALESCE(run.duel_received_at,clock_timestamp())<=v.duel_ends_at+interval '24 hours')),distance_km=metrics.distance_km,$replacement$);
 IF updated=source THEN RAISE EXCEPTION 'Unexpected recover_duel_attempt source'; END IF;
 EXECUTE updated;
 source:=pg_get_functiondef('public.finalize_duel_activity(uuid,uuid,numeric,jsonb)'::regprocedure);
 updated:=replace(source,'UPDATE public.duel_participations SET distance_km=metrics.distance_km,',
 $replacement$UPDATE public.duel_participations SET settlement_eligible=(v.status::text='accepted' AND (v.duel_ends_at IS NULL OR COALESCE(run.duel_received_at,clock_timestamp())<=v.duel_ends_at+interval '24 hours')),distance_km=metrics.distance_km,$replacement$);
 IF updated=source THEN RAISE EXCEPTION 'Unexpected finalize_duel_activity source'; END IF;
 -- Activity insertion may already have recovered and settled the duel through its existing trigger.
 -- Preserve the result stamped by that trigger; do not regress a finished attempt on retry.
 updated:=replace(updated,' WHERE id=part.id;', ' WHERE id=part.id AND attempt_status<>''finished'';');
 EXECUTE updated;
END $patch$;
CREATE INDEX IF NOT EXISTS challenge_invites_expiry_due ON public.challenge_invites(duel_ends_at) WHERE status='accepted';
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
SELECT cron.schedule('freakout-duel-expiration-hourly','0 * * * *','SELECT public.expire_duels();');