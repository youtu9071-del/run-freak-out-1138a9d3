import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Pause, Square, Timer, ChevronLeft, Shield, ShieldAlert, ShieldX, MapPin, Gauge, Flame, Crosshair, Trophy, Camera } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { calculateCalories } from "@/lib/gamification";
import { GpsPoint, analyzeSpeed, analyzeSession, CheatAlert, SessionIntegrity } from "@/lib/anticheat";
import { calculateFP, saveActivity } from "@/lib/freakPoints";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { lazy, Suspense } from "react";
import { requestNotifPermission, showActivityNotification, hideActivityNotification } from "@/lib/activityNotification";
import { readDuelContext, queueDuel, syncDuels, DUEL_CONTEXT_KEY } from "@/lib/duelSync";
import { toast } from "sonner";
import { advanceGps, newGpsState, validFix, RunPoint } from "@/lib/gpsEngine";
import { queueActivity, syncActivities } from "@/lib/activitySync";
import { readEventContext, clearEventContext, setEventContext } from "@/lib/eventContext";
import { isAndroidGps, NativeGps, replayNativeFixes } from "@/lib/nativeGps";

const ActivityMap = lazy(() => import("@/components/ActivityMap"));
const RunShareCard = lazy(() => import("@/components/RunShareCard"));

type TrackingState = "idle" | "running" | "paused" | "finished";

export default function ActivityScreen() {
  const navigate = useNavigate();
  const { user, profile, refreshProfile, loading: authLoading } = useAuth();
  const [state, setState] = useState<TrackingState>("idle");
  const [seconds, setSeconds] = useState(0);
  const [distance, setDistance] = useState(0);
  const [gpsPoints, setGpsPoints] = useState<GpsPoint[]>([]);
  const [initialPos, setInitialPos] = useState<{ lat: number; lng: number } | null>(null);
  const [steps, setSteps] = useState(0);
  const [gpsStatus, setGpsStatus] = useState<"waiting" | "active" | "denied" | "unavailable">("waiting");
  const [integrity, setIntegrity] = useState<SessionIntegrity | null>(null);
  const [liveAlerts, setLiveAlerts] = useState<CheatAlert[]>([]);
  const [savedFp, setSavedFp] = useState<number | null>(null);
  const [recenterKey, setRecenterKey] = useState(0);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [showShare, setShowShare] = useState(false);
  const intervalRef = useRef<number | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const gpsEngineRef = useRef(newGpsState());
  const rawPointsRef = useRef<GpsPoint[]>([]);
  const traceRef = useRef<RunPoint[]>([]);
  const activityIdRef = useRef(crypto.randomUUID());
  const activityStartRef = useRef<number | null>(null);
  const restoredRef = useRef(false);
  const wakeLockRef = useRef<any>(null);
  const lastFixRef = useRef<number>(0);
  // Chrono ancré sur l'horloge murale : la veille / le verrouillage ne fait plus perdre de temps
  const runStartRef = useRef<number | null>(null);
  const baseSecondsRef = useRef(0);
  const snapshotRef = useRef<any>(null);
  const duelRef = useRef(readDuelContext());
  const eventRef = useRef(readEventContext());
  const finishingRef = useRef(false);
  const nativeRecoveryRef = useRef<Promise<ReturnType<typeof replayNativeFixes> | null> | null>(null);


  // ─── Persistance de la course (reprise automatique après veille / fermeture) ───
  const RUN_KEY = "freakout_active_run";

  /** Écrit immédiatement l'état complet de la course (appelable hors cycle React). */
  const persistNow = useCallback(() => {
    const snap = snapshotRef.current;
    if (!snap || (snap.state !== "running" && snap.state !== "paused")) return;
    try {
      const live =
        snap.state === "running" && runStartRef.current
          ? baseSecondsRef.current + Math.max(0, Math.floor((Date.now() - runStartRef.current) / 1000))
          : snap.seconds;
      localStorage.setItem(RUN_KEY, JSON.stringify({ ...snap, seconds: live, savedAt: Date.now() }));
    } catch { /* quota */ }
  }, []);

  const recoverNativeGps = useCallback(() => {
    if (!isAndroidGps() || !user) return Promise.resolve(null);
    if (nativeRecoveryRef.current) return nativeRecoveryRef.current;
    nativeRecoveryRef.current = (async () => {
      const run = await NativeGps.read({ runId: activityIdRef.current, userId: user.id });
      if (run.runId !== activityIdRef.current || run.userId !== user.id) throw new Error("Course Android incohérente");
      const replay = replayNativeFixes(run.points);
      gpsEngineRef.current = replay.engine;
      traceRef.current = replay.trace;
      rawPointsRef.current = replay.raw;
      setGpsPoints(replay.trace);
      setDistance(replay.distance);
      const last = replay.raw.at(-1);
      if (last) {
        setGpsAccuracy(last.accuracy);
        setInitialPos({ lat: last.lat, lng: last.lng });
        setGpsStatus(last.accuracy <= 50 ? "active" : "unavailable");
      }
      return replay;
    })().finally(() => { nativeRecoveryRef.current = null; });
    return nativeRecoveryRef.current;
  }, [user?.id]);

  useEffect(() => {
    if (!isAndroidGps() || (state !== "running" && state !== "paused")) return;
    const recover = () => {
      if (finishingRef.current) return;
      void recoverNativeGps().catch(() => { setGpsStatus("unavailable"); });
    };
    recover();
    const timer = window.setInterval(recover, 5000);
    document.addEventListener("visibilitychange", recover);
    window.addEventListener("focus", recover);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", recover);
      window.removeEventListener("focus", recover);
    };
  }, [state, recoverNativeGps]);




  // ─── Pedometer ───
  useEffect(() => {
    if (state !== "running") return;

    if ('Accelerometer' in window) {
      try {
        const sensor = new (window as any).Accelerometer({ frequency: 30 });
        let lastMag = 9.8;
        let cooldown = false;

        sensor.addEventListener('reading', () => {
          const mag = Math.sqrt(sensor.x ** 2 + sensor.y ** 2 + sensor.z ** 2);
          const delta = Math.abs(mag - lastMag);
          lastMag = mag;
          if (delta > 2.5 && !cooldown) {
            setSteps(s => s + 1);
            cooldown = true;
            setTimeout(() => { cooldown = false; }, 250);
          }
        });

        sensor.start();
        return () => sensor.stop();
      } catch { /* fallback */ }
    }

    let lastMagnitude = 9.8;
    let cooldown = false;
    let samples: number[] = [];

    const handleMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity;
      if (!acc || acc.y === null) return;
      const magnitude = Math.sqrt((acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2);
      samples.push(magnitude);
      if (samples.length > 5) samples.shift();
      const smoothed = samples.reduce((a, b) => a + b, 0) / samples.length;
      const delta = Math.abs(smoothed - lastMagnitude);
      lastMagnitude = smoothed;
      if (delta > 2.2 && !cooldown) {
        setSteps(s => s + 1);
        cooldown = true;
        setTimeout(() => { cooldown = false; }, 280);
      }
    };

    window.addEventListener("devicemotion", handleMotion);
    return () => window.removeEventListener("devicemotion", handleMotion);
  }, [state]);

  // ─── Initial GPS fix on mount (so map centers on real location, not default) ───
  useEffect(() => {
    if (isAndroidGps()) return;
    if (!navigator.geolocation) {
      setGpsStatus("unavailable");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setInitialPos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) setGpsStatus("denied");
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
  }, []);

  // ─── Moteur GPS haute précision ───
  // Géométrie brute validée, partagée avec le journal GPS natif Android.
  const startGps = useCallback(() => {
    if (isAndroidGps()) {
      if (!user) { setGpsStatus("denied"); return; }
      void NativeGps.start({ runId: activityIdRef.current, userId: user.id })
        .then(() => recoverNativeGps())
        .catch((error: unknown) => {
          setGpsStatus("denied");
          baseSecondsRef.current += runStartRef.current ? Math.max(0, Math.floor((Date.now()-runStartRef.current)/1000)) : 0;
          runStartRef.current = null;
          setState("paused");
          toast.error(error instanceof Error ? error.message : "Le GPS Android n’a pas démarré");
        });
      return;
    }
    if (!navigator.geolocation) {
      setGpsStatus("unavailable");
      return;
    }

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsStatus("active");
        lastFixRef.current = Date.now();
        const acc = pos.coords.accuracy ?? 999;
        setGpsAccuracy(acc);

        const raw: GpsPoint = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          timestamp: pos.timestamp,
          accuracy: acc,
        };

        if (!validFix(raw)) return;
        rawPointsRef.current.push(raw);
        const update = advanceGps(gpsEngineRef.current, raw);
        if (update.quality === "invalid") return;
        if (update.quality === "weak") setGpsStatus("unavailable");
        if (update.points.length) {
          traceRef.current.push(...update.points);
          setGpsPoints(prev => [...prev, ...update.points]);
        }
        if (update.distance > 0) setDistance(prev => prev + update.distance);

      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) setGpsStatus("denied");
        else setGpsStatus("unavailable");
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
    );

    watchIdRef.current = id;
  }, [user?.id, recoverNativeGps]);


  const stopGps = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  // ─── Suivi en arrière-plan renforcé (façon Strava) ───
  // 1) Wake Lock : empêche la mise en veille de l'écran pendant la course.
  // 2) Watchdog : si le navigateur gèle le watchPosition (onglet en arrière-plan),
  //    on le relance dès le retour au premier plan ou après 20 s sans fix.
  useEffect(() => {
    if (isAndroidGps()) return; // Android owns the foreground service; no screen wake lock.
    if (state !== "running") {
      if (wakeLockRef.current) {
        try { wakeLockRef.current.release(); } catch { /* ignore */ }
        wakeLockRef.current = null;
      }
      return;
    }

    const acquireWakeLock = async () => {
      try {
        const wl = (navigator as any).wakeLock;
        if (wl && !wakeLockRef.current) wakeLockRef.current = await wl.request("screen");
      } catch { /* non supporté */ }
    };
    acquireWakeLock();

    const restartWatch = () => {
      stopGps();
      // The engine breaks segments across long gaps; a watcher restart alone does not erase a valid anchor.
      lastFixRef.current = Date.now();
      startGps();
    };

    const onVisibility = () => {
      if (document.visibilityState !== "visible") {
        // Écran éteint / app en arrière-plan : on ne coupe JAMAIS le suivi,
        // on sauvegarde simplement l'état pour pouvoir reprendre sans perte.
        persistNow();
        return;
      }
      acquireWakeLock();
      // Retour au premier plan : le navigateur a pu geler watchPosition → on le relance
      if (Date.now() - lastFixRef.current > 8000) restartWatch();
    };

    const onResume = () => { acquireWakeLock(); restartWatch(); };

    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("resume", onResume);
    window.addEventListener("pagehide", persistNow);
    window.addEventListener("beforeunload", persistNow);
    (document as any).addEventListener?.("freeze", persistNow);

    // Watchdog actif même écran éteint : si aucun fix depuis 45 s, on relance le watcher.
    const watchdog = window.setInterval(() => {
      persistNow();
      const idle = Date.now() - lastFixRef.current;
      if (idle > (document.visibilityState === "visible" ? 20000 : 45000)) restartWatch();
    }, 10000);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("resume", onResume);
      window.removeEventListener("pagehide", persistNow);
      window.removeEventListener("beforeunload", persistNow);
      (document as any).removeEventListener?.("freeze", persistNow);
      window.clearInterval(watchdog);
      if (wakeLockRef.current) {
        try { wakeLockRef.current.release(); } catch { /* ignore */ }
        wakeLockRef.current = null;
      }
    };
  }, [state, startGps, stopGps]);

  // ─── Chrono ancré sur l'horloge murale ───
  // Le temps est recalculé depuis l'instant de départ : mise en veille, verrouillage
  // ou gel de l'onglet ne font plus perdre une seule seconde.
  useEffect(() => {
    if (state !== "running") {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    if (runStartRef.current === null) runStartRef.current = Date.now();
    const tick = () => {
      const started = runStartRef.current ?? Date.now();
      setSeconds(baseSecondsRef.current + Math.max(0, Math.floor((Date.now() - started) / 1000)));
    };
    tick();
    intervalRef.current = window.setInterval(tick, 1000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [state]);

  // ─── Anti-cheat speed check ───
  useEffect(() => {
    if (state !== "running" || seconds === 0) return;
    const currentSpeed = distance / (seconds / 3600);
    const alert = analyzeSpeed(currentSpeed);
    if (alert) {
      setLiveAlerts(prev => {
        if (prev.length > 0 && prev[prev.length - 1].level === alert.level) return prev;
        return [...prev.slice(-4), alert];
      });
    }
  }, [seconds, distance, state]);

  // ─── Notification persistante course active (style FREAK-OUT) ───
  useEffect(() => {
    if (state !== "running" || isAndroidGps()) return;
    showActivityNotification(seconds, distance);
    const t = window.setInterval(() => showActivityNotification(seconds, distance), 5000);
    return () => window.clearInterval(t);
  }, [state, seconds, distance]);

  useEffect(() => {
    if (state === "idle" || state === "finished") hideActivityNotification();
    document.title =
      state === "running" || state === "paused"
        ? `FREAK-OUT · ${distance.toFixed(2)} km`
        : "FREAK OUT";
    return () => { document.title = "FREAK OUT"; };
  }, [state, distance]);

  // ─── Reprise automatique d'une course en cours (retour de veille / notification) ───
  useEffect(() => {
    if (restoredRef.current || authLoading || !user) return;
    restoredRef.current = true;
    try {
      const raw = localStorage.getItem(RUN_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved?.userId && saved.userId !== user?.id) return;
      if (!saved || (saved.state !== "running" && saved.state !== "paused")) return;
      const running = saved.state === "running";
      // Le temps écoulé pendant que le téléphone était verrouillé est réintégré
      const elapsedSinceSave = running && saved.savedAt
        ? Math.max(0, Math.floor((Date.now() - saved.savedAt) / 1000))
        : 0;
      baseSecondsRef.current = (saved.seconds || 0) + elapsedSinceSave;
      runStartRef.current = running ? Date.now() : null;
      setSeconds(baseSecondsRef.current);
      setDistance(saved.distance || 0);
      setSteps(saved.steps || 0);
      activityIdRef.current = saved.activityId || crypto.randomUUID();
      activityStartRef.current = saved.activityStartedAt || saved.savedAt - baseSecondsRef.current * 1000;
      traceRef.current = saved.trace || saved.duelTrace || saved.gpsPoints || [];
      rawPointsRef.current = saved.rawPoints || [];
      gpsEngineRef.current = newGpsState();
      const pts: GpsPoint[] = saved.gpsPoints || [];
      if (saved.duel && saved.duel.userId === user?.id) {
        duelRef.current = saved.duel;

      }
      if (saved.event && (!saved.event.userId || saved.event.userId === user?.id)) {
        eventRef.current = saved.event;
      }
      setGpsPoints(pts);
      if (pts.length) {

        setInitialPos({ lat: pts[pts.length - 1].lat, lng: pts[pts.length - 1].lng });
      }
      setState(saved.state);
      if (running) startGps();
    } catch { /* ignore */ }
  }, [startGps, authLoading, user?.id]);

  // ─── Sauvegarde continue de l'état de la course ───
  useEffect(() => {
    if (state === "running" || state === "paused") {
      const snap = {
        state,
        seconds,
        distance,
        steps,
        userId: user?.id,
        activityId: activityIdRef.current,
        activityStartedAt: activityStartRef.current,
        trace: traceRef.current,
        rawPoints: rawPointsRef.current.slice(-800),
        gpsPoints: gpsPoints.slice(-800),
        ...(duelRef.current ? { duel: duelRef.current, duelTrace: traceRef.current } : {}),
        ...(eventRef.current ? { event: eventRef.current } : {}),
        savedAt: Date.now(),
      };
      snapshotRef.current = snap;
      try { localStorage.setItem(RUN_KEY, JSON.stringify(snap)); } catch { /* quota */ }
    } else if (state === "finished") {
      snapshotRef.current = null;
      localStorage.removeItem(RUN_KEY);
    }
  }, [state, seconds, distance, steps, gpsPoints]);


  // ─── Controls ───
  const handleStart = async () => {
    if (!isAndroidGps()) await requestNotifPermission();
    baseSecondsRef.current = 0;
    runStartRef.current = Date.now();
    activityStartRef.current = Date.now();
    if (duelRef.current && user) {
      duelRef.current = { ...duelRef.current, userId: user.id, startedAt: Date.now() };
      localStorage.setItem(DUEL_CONTEXT_KEY, JSON.stringify(duelRef.current));
    }
    if (eventRef.current && user) {
      eventRef.current = { ...eventRef.current, userId: user.id, startedAt: Date.now() };
      setEventContext(eventRef.current);
    }
    setState("running");
    startGps();
  };
  const handlePause = async () => {
    if (isAndroidGps()) {
      try {
        if (nativeRecoveryRef.current) await nativeRecoveryRef.current;
        await NativeGps.pause({ runId: activityIdRef.current });
        await recoverNativeGps();
      } catch { toast.error("Impossible de confirmer la pause GPS. Réessaie."); return; }
    }
    baseSecondsRef.current = seconds;
    runStartRef.current = null;
    setState("paused");
    stopGps();
    persistNow();
  };
  const handleResume = () => {
    gpsEngineRef.current = newGpsState();
    runStartRef.current = Date.now();
    setState("running");
    startGps();
  };

  const handleFinish = async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    let finalDistance = distance;
    let finalPointCount = gpsPoints.length;
    if (isAndroidGps()) {
      try {
        if (nativeRecoveryRef.current) await nativeRecoveryRef.current;
        await NativeGps.finish({ runId: activityIdRef.current });
        const recovered = await recoverNativeGps();
        if (!recovered) throw new Error("Points GPS non récupérés");
        finalDistance = recovered.distance;
        finalPointCount = recovered.trace.length;
      } catch {
        finishingRef.current = false;
        toast.error("Course non finalisée : les points GPS Android restent sauvegardés. Réessaie.");
        return;
      }
    }
    const finalSeconds = runStartRef.current === null ? seconds : baseSecondsRef.current + Math.max(0, Math.floor((Date.now() - runStartRef.current) / 1000));
    const duel = duelRef.current;
    const duelRun = duel && user ? {
      distance_km: finalDistance, duration_seconds: finalSeconds,
      gps_points: traceRef.current,
      gps_version: 2,
      started_at: new Date(activityStartRef.current ?? Date.now() - finalSeconds * 1000).toISOString(),
      created_at: new Date().toISOString(),
    } : null;
    hideActivityNotification();
    stopGps();
    setSeconds(finalSeconds);
    // La progression est traitée atomiquement lors de l’insertion de l’activité ;
    // le contexte local n'est plus nécessaire une fois la course terminée.
    eventRef.current = null;
    clearEventContext();
    const speed = finalSeconds > 2 && finalDistance > 0 ? finalDistance / (finalSeconds / 3600) : 0;
    // Pas cohérents : impossible de parcourir 1 km avec 0 pas → estimation GPS (~1250 pas/km)
    const finalSteps = Math.max(steps, finalDistance >= 0.1 ? Math.round(finalDistance * 1250) : 0);
    const result = analyzeSession(traceRef.current, steps, finalDistance, speed);

    // ─── No-movement guard : bloque toute attribution de FP si l'utilisateur n'a pas bougé ───
    // Conditions cumulatives : distance mesurée < 50 m ET moins de 5 points GPS valides ET pas de pas détectés
    const didNotMove =
      finalDistance < 0.05 &&
      finalPointCount < 5 &&
      steps < 20;

    if (didNotMove) {
      result.isBlocked = true;
      result.status = "fraud";
      result.alerts = [
        ...result.alerts,
        { level: "fraud", reason: "Aucun déplacement détecté — FP non attribués", timestamp: Date.now() },
      ];
    }

    setIntegrity(result);

    const fp = calculateFP(finalDistance, finalSteps);
    const totalFp = result.isBlocked ? 0 : fp.totalFp;
    const cal = calculateCalories(finalDistance);
    try {
    if (duelRun && duel && user) {
      queueDuel({ inviteId: duel.id, activityId: activityIdRef.current, userId: user.id,
        startedAt: duel.startedAt ?? gpsPoints[0]?.timestamp ?? Date.now() - finalSeconds * 1000,
        run: { ...duelRun, steps: finalSteps, avg_speed: Math.round(speed * 100) / 100,
          calories: cal, fp_from_km: fp.fpFromKm, fp_from_steps: fp.fpFromSteps,
          total_fp: totalFp, integrity_status: result.status },
      });
      setSeconds(finalSeconds);
    }

    else if (user) {
      queueActivity({ id: activityIdRef.current, user_id: user.id,
        started_at: new Date(activityStartRef.current ?? Date.now() - finalSeconds * 1000).toISOString(),
        created_at: new Date().toISOString(), gps_version: 2,
        distance_km: finalDistance, steps: finalSteps, duration_seconds: finalSeconds,
        avg_speed: Math.round(speed * 100) / 100, calories: cal,
        fp_from_km: fp.fpFromKm, fp_from_steps: 0, total_fp: totalFp,
        integrity_status: result.status, gps_points: traceRef.current as any,
      });
    }
    } catch {
      finishingRef.current = false;
      toast.error("Course non sauvegardée : libère de l’espace puis réessaie. La course reste ouverte.");
      setState("paused");
      baseSecondsRef.current = finalSeconds; runStartRef.current = null;
      return;
    }
    // The full raw Android log is kept until the UUID outbox write succeeds.
    // Cleanup cannot invalidate the already-durable queued run.
    if (isAndroidGps() && user) {
      void NativeGps.clear({ runId: activityIdRef.current, userId: user.id }).catch(() => {});
    }
    setState("finished");
    // Save locally
    const activity = {
      id: Date.now().toString(),
      date: new Date().toISOString().split("T")[0],
      distanceKm: Math.round(finalDistance * 100) / 100,
      steps: finalSteps,
      durationMin: Math.round(finalSeconds / 60),
      avgSpeed: Math.round(speed * 100) / 100,
      calories: cal,
      fpFromKm: fp.fpFromKm,
      fpFromSteps: fp.fpFromSteps,
      totalFp,
      status: result.status,
    };
    saveActivity(activity);
    setSavedFp(totalFp);

    // Save to DB
    if (user) {
      if (duelRun) await syncDuels(user.id);
      else await syncActivities(user.id);

      // Les stats du profil sont synchronisées automatiquement par un trigger en base


      // If this was a team-challenge run, submit the participation
      try {
        const raw = sessionStorage.getItem("active_team_challenge");
        if (raw && !result.isBlocked) {
          const ctx = JSON.parse(raw);
          if (ctx?.id) {
            await supabase.rpc("submit_team_challenge_run" as any, {
              p_challenge_id: ctx.id,
              p_distance_km: activity.distanceKm,
              p_duration_seconds: seconds,
              p_total_fp: totalFp,
            });
            sessionStorage.removeItem("active_team_challenge");
          }
        }
      } catch { /* ignore */ }



      await refreshProfile();
      // Deuxième passe : garantit l'affichage du nouveau rang même si la réplication tarde
      setTimeout(() => { refreshProfile(); }, 1500);
    }
  };


  // ─── Vitesse & allure : précision renforcée ───
  // Vitesse moyenne réelle (km/h) = distance / temps écoulé, 2 décimales.
  const speed = seconds > 2 && distance > 0 ? distance / (seconds / 3600) : 0;
  const calories = calculateCalories(distance);
  // Allure (s/km) : calculée seulement à partir de 100 m pour éviter les valeurs absurdes.
  const paceSec = distance >= 0.1 && seconds > 0 ? seconds / distance : 0;
  // Un kilomètre ne peut pas être parcouru avec zéro pas :
  // si le capteur de pas est absent/bloqué, on estime les pas depuis la distance GPS (~1250 pas/km).
  const estimatedSteps = Math.round(distance * 1250);
  const displaySteps = Math.max(steps, distance >= 0.1 ? estimatedSteps : 0);
  const stepsEstimated = displaySteps > steps;

  const formatTime = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return h > 0
      ? `${h}:${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`
      : `${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  };

  const formatPace = () => {
    if (!paceSec || !isFinite(paceSec)) return "--:--";
    const m = Math.floor(paceSec / 60);
    const s = Math.round(paceSec % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const integrityIcon = () => {
    if (!integrity) return null;
    if (integrity.status === "clean") return <Shield className="w-5 h-5 text-primary" />;
    if (integrity.status === "suspect") return <ShieldAlert className="w-5 h-5 text-accent" />;
    return <ShieldX className="w-5 h-5 text-destructive" />;
  };

  const MiniStat = ({
    icon: Icon,
    label,
    value,
    unit,
    tone = "default",
    delay = 0,
  }: { icon: typeof Timer; label: string; value: string; unit?: string; tone?: "default" | "primary" | "accent"; delay?: number }) => (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className="rounded-2xl bg-foreground/[0.03] border border-foreground/[0.06] px-3 py-2.5"
    >
      <div className="flex items-center gap-1.5 mb-1">
        <Icon className={`w-3.5 h-3.5 ${tone === "primary" ? "text-primary" : tone === "accent" ? "text-accent" : "text-muted-foreground"}`} />
        <span className="text-[9px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">{label}</span>
      </div>
      <div className="flex items-baseline gap-1">
        <motion.span
          key={value}
          initial={{ opacity: 0.55, y: 2 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="font-display font-black text-lg leading-none text-foreground tabular-nums"
        >
          {value}
        </motion.span>
        {unit && <span className="text-[10px] text-muted-foreground font-medium">{unit}</span>}
      </div>
    </motion.div>
  );

  // ─────────────── Écran de fin de course ───────────────
  if (state === "finished") {
    const blocked = integrity?.isBlocked;
    return (
      <div className="min-h-[100dvh] max-w-lg mx-auto px-5 pt-[calc(env(safe-area-inset-top)+2rem)] pb-[calc(env(safe-area-inset-bottom)+7rem)] flex flex-col">
        <div className="absolute inset-0 -z-10 gradient-hero pointer-events-none" />

        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, ease: [0.34, 1.56, 0.64, 1] }} className="text-center">
          <div className={`relative w-24 h-24 mx-auto rounded-full flex items-center justify-center ${blocked ? "bg-destructive/15" : "gradient-primary neon-glow-strong"}`}>
            {blocked ? <ShieldX className="w-10 h-10 text-destructive" /> : <Trophy className="w-10 h-10 text-primary-foreground" />}
            {!blocked && <span className="pulse-ring absolute inset-0 rounded-full" />}
          </div>
          <p className="mt-5 text-[11px] uppercase tracking-[0.3em] text-muted-foreground font-semibold">
            {blocked ? "Session rejetée" : "Course terminée"}
          </p>
          <h1 className={`font-display font-black text-3xl mt-1 leading-tight ${blocked ? "text-destructive" : "text-gradient-primary"}`}>
            {blocked ? "AUCUN POINT" : `Beau travail, @${profile?.username || "runner"} !`}
          </h1>
        </motion.div>


        {/* Distance héro */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="mt-8 text-center">
          <p className="font-display font-black text-[4.5rem] leading-none tracking-tight text-foreground neon-text tabular-nums">
            {distance.toFixed(2)}
          </p>
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mt-2">kilomètres</p>
        </motion.div>

        {/* Récap */}
        <div className="grid grid-cols-2 gap-2.5 mt-8">
          <MiniStat icon={Timer} label="Durée" value={formatTime(seconds)} delay={0.25} />
          <MiniStat icon={Gauge} label="Allure" value={formatPace()} unit="/km" tone="primary" delay={0.3} />
          <div className="col-span-2">
            <MiniStat icon={Flame} label="Calories" value={String(calories)} unit="kcal" tone="accent" delay={0.35} />
          </div>
        </div>

        {/* FP */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.55, ease: [0.34, 1.56, 0.64, 1] }}
          className={`mt-5 rounded-3xl p-5 text-center border ${blocked ? "bg-destructive/10 border-destructive/30" : "bg-primary/10 border-primary/30 neon-glow"}`}
        >
          <p className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground font-semibold">Freak Points gagnés</p>
          <p className={`font-display font-black text-4xl mt-1 ${blocked ? "text-destructive" : "text-primary"}`}>
            {blocked ? "0" : `+${(savedFp ?? 0).toFixed(1)}`}
          </p>
          {integrity && (
            <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
              {integrityIcon()}
              <span>
                {integrity.status === "clean" ? "Session vérifiée" : integrity.status === "suspect" ? "Session suspecte" : "Session invalidée"}
              </span>
            </div>
          )}
        </motion.div>

        {/* Carte de performance partageable */}
        <motion.button
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => setShowShare(true)}
          aria-label="Créer une image de performance"
          className="mt-4 w-full rounded-2xl bg-foreground/[0.04] border border-foreground/10 py-3.5 flex items-center justify-center gap-2 text-foreground/90"
        >
          <Camera className="w-5 h-5 text-primary" />
          <span className="text-xs font-display font-black tracking-[0.18em] uppercase">Image de performance</span>
        </motion.button>

        <AnimatePresence>
          {showShare && (
            <Suspense fallback={null}>
              <RunShareCard
                onClose={() => setShowShare(false)}
                data={{
                  runDate: activityStartRef.current ? new Date(activityStartRef.current).toISOString() : undefined,
                  username: profile?.username || "runner",
                  avatarUrl: profile?.avatar_url ?? null,
                  levelName: (profile as any)?.level_name ?? null,
                  distanceKm: distance,
                  durationSeconds: seconds,
                  paceLabel: formatPace(),
                  speedKmh: speed,
                  fp: savedFp ?? 0,
                  gpsPoints: gpsPoints.map((p) => ({ lat: p.lat, lng: p.lng })),
                }}
              />
            </Suspense>
          )}
        </AnimatePresence>

        <motion.button
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.65 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => navigate("/")}
          className="mt-3 w-full rounded-2xl gradient-primary py-4 font-display font-black tracking-wide text-primary-foreground neon-glow"
        >
          RETOUR À L'ACCUEIL
        </motion.button>
      </div>
    );
  }

  // ─────────────── Écran de course ───────────────
  return (
    <div className="h-[100dvh] max-w-lg mx-auto flex flex-col overflow-hidden">
      {/* Carte GPS — élément principal */}
      <div className="relative flex-1 min-h-[34vh] overflow-hidden">
        <Suspense fallback={<div className="w-full h-full bg-muted animate-pulse" />}>
          <ActivityMap gpsPoints={gpsPoints} initialPosition={initialPos} recenterKey={recenterKey} avatarUrl={profile?.avatar_url ?? null} />
        </Suspense>

        {/* Dégradés d'intégration */}
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-background/80 to-transparent z-10 pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-background to-transparent z-10 pointer-events-none" />

        {/* Barre supérieure */}
        <div className="absolute top-[calc(env(safe-area-inset-top)+0.75rem)] inset-x-3 z-20 flex items-center gap-2">
          <button
            onClick={() => navigate("/")}
            className="w-10 h-10 rounded-full glass-strong flex items-center justify-center shrink-0"
            aria-label="Retour"
          >
            <ChevronLeft className="w-5 h-5 text-foreground" />
          </button>

          <AnimatePresence>
            {state === "running" && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-strong text-[10px] font-bold uppercase tracking-[0.15em] text-primary"
              >
                <motion.span
                  animate={{ opacity: [1, 0.25, 1] }}
                  transition={{ duration: 1.4, repeat: Infinity }}
                  className="w-1.5 h-1.5 rounded-full bg-primary"
                />
                Course en cours
              </motion.div>
            )}
            {state === "paused" && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-strong text-[10px] font-bold uppercase tracking-[0.15em] text-accent"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-accent" />
                En pause
              </motion.div>
            )}
          </AnimatePresence>

          {(() => {
            const level =
              gpsAccuracy === null ? 0 : gpsAccuracy <= 8 ? 4 : gpsAccuracy <= 15 ? 3 : gpsAccuracy <= 30 ? 2 : 1;
            const label = ["", "Faible", "Moyen", "Bon", "Excellent"][level];
            const tone =
              gpsStatus !== "active"
                ? gpsStatus === "denied"
                  ? "text-destructive"
                  : "text-muted-foreground"
                : level >= 3
                ? "text-primary"
                : level === 2
                ? "text-accent"
                : "text-destructive";
            return (
              <div
                className={`ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold glass-strong shrink-0 ${tone}`}
              >
                <MapPin className="w-3.5 h-3.5" />
                {gpsStatus === "active"
                  ? label || "GPS"
                  : gpsStatus === "denied"
                  ? "Refusé"
                  : gpsStatus === "unavailable"
                  ? "Indispo."
                  : "Recherche"}
                {gpsStatus === "active" && (
                  <span className="flex items-end gap-[2px] ml-0.5">
                    {[1, 2, 3, 4].map((i) => (
                      <motion.span
                        key={i}
                        animate={{ opacity: i <= level ? 1 : 0.25 }}
                        transition={{ duration: 0.3 }}
                        className="w-[3px] rounded-full bg-current"
                        style={{ height: 3 + i * 2.5 }}
                      />
                    ))}
                  </span>
                )}
              </div>
            );
          })()}


        </div>

        {/* Recentrer */}
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={() => setRecenterKey((k) => k + 1)}
          className="absolute right-3 bottom-8 z-20 w-11 h-11 rounded-full glass-strong flex items-center justify-center text-primary shadow-elevation"
          aria-label="Recentrer la carte"
        >
          <Crosshair className="w-5 h-5" />
        </motion.button>
      </div>

      {/* Alertes anti-triche */}
      <AnimatePresence>
        {liveAlerts.length > 0 && state === "running" && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="px-4 overflow-hidden relative z-20">
            <div
              className={`rounded-2xl p-3 flex items-center gap-3 border ${
                liveAlerts[liveAlerts.length - 1].level === "fraud" ? "bg-destructive/10 border-destructive/30" : "bg-accent/10 border-accent/30"
              }`}
            >
              {liveAlerts[liveAlerts.length - 1].level === "fraud" ? (
                <ShieldX className="w-5 h-5 text-destructive shrink-0" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-accent shrink-0" />
              )}
              <p className="text-xs font-medium text-foreground">{liveAlerts[liveAlerts.length - 1].reason}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bandeau événement lié à la course */}
      {eventRef.current && (
        <div className="px-4 pb-2 relative z-20">
          <div className="rounded-2xl bg-primary/10 border border-primary/30 px-3 py-2 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-primary shrink-0" />
            <p className="text-xs font-medium text-foreground truncate">
              🎉 {eventRef.current.title} — objectif {eventRef.current.distance} km
            </p>
          </div>
        </div>
      )}

      {/* Panneau statistiques + contrôles */}
      <div className="relative z-20 -mt-6 px-3 pb-[calc(env(safe-area-inset-bottom)+5.5rem)]">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.34, 1.56, 0.64, 1] }}
          className="glass-strong rounded-[28px] px-4 pt-5 pb-4 shadow-premium"
        >
          {/* Distance — statistique principale */}
          <div className="text-center">
            <p className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground font-semibold">Distance</p>
            <div className="flex items-end justify-center gap-2 mt-1">
              <motion.span
                key={distance.toFixed(2)}
                initial={{ opacity: 0.6, scale: 0.99 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.25 }}
                className="font-display font-black text-[3.75rem] leading-[0.9] tracking-tight text-foreground neon-text tabular-nums"
              >
                {distance.toFixed(2)}
              </motion.span>
              <span className="font-display font-bold text-base text-muted-foreground pb-2">km</span>
            </div>
          </div>

          {/* Grille de stats secondaires */}
          <div className="grid grid-cols-2 gap-2 mt-4">
            <MiniStat icon={Timer} label="Durée" value={formatTime(seconds)} delay={0.05} />
            <MiniStat icon={Gauge} label="Allure" value={formatPace()} unit="/km" tone="primary" delay={0.1} />
            <div className="col-span-2">
              <MiniStat icon={Flame} label="Calories" value={String(calories)} unit="kcal" tone="accent" delay={0.15} />
            </div>
          </div>

          {/* Contrôles */}
          <div className="mt-5 flex items-center justify-center gap-5 min-h-[104px]">
            <AnimatePresence mode="wait">
              {state === "idle" && (
                <motion.button
                  key="start"
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.7, opacity: 0 }}
                  transition={{ ease: [0.34, 1.56, 0.64, 1] }}
                  whileTap={{ scale: 0.93 }}
                  onClick={handleStart}
                  className="relative w-[104px] h-[104px] rounded-full gradient-primary flex flex-col items-center justify-center neon-glow-strong"
                >
                  <span className="pulse-ring absolute inset-0 rounded-full" />
                  <Play className="w-7 h-7 text-primary-foreground ml-1" />
                  <span className="mt-1 font-display font-black text-[11px] tracking-[0.2em] text-primary-foreground">DÉMARRER</span>
                </motion.button>
              )}

              {state === "running" && (
                <motion.div key="running" className="flex items-center gap-5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>
                  <motion.button
                    whileTap={{ scale: 0.93 }}
                    onClick={handlePause}
                    className="w-[92px] h-[92px] rounded-full bg-foreground/[0.06] border border-foreground/10 flex flex-col items-center justify-center backdrop-blur-sm"
                  >
                    <Pause className="w-6 h-6 text-foreground" />
                    <span className="mt-1 font-display font-black text-[10px] tracking-[0.18em] text-muted-foreground">PAUSE</span>
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.93 }}
                    onClick={() => setConfirmFinish(true)}
                    className="w-[72px] h-[72px] rounded-full bg-destructive/15 border border-destructive/40 flex flex-col items-center justify-center"
                  >
                    <Square className="w-5 h-5 text-destructive" />
                    <span className="mt-1 font-display font-black text-[9px] tracking-[0.16em] text-destructive">FIN</span>
                  </motion.button>
                </motion.div>
              )}

              {state === "paused" && (
                <motion.div key="paused" className="flex items-center gap-5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>
                  <motion.button
                    whileTap={{ scale: 0.93 }}
                    onClick={handleResume}
                    className="w-[104px] h-[104px] rounded-full gradient-primary flex flex-col items-center justify-center neon-glow"
                  >
                    <Play className="w-7 h-7 text-primary-foreground ml-1" />
                    <span className="mt-1 font-display font-black text-[10px] tracking-[0.18em] text-primary-foreground">REPRENDRE</span>
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.93 }}
                    onClick={() => setConfirmFinish(true)}
                    className="w-[72px] h-[72px] rounded-full bg-destructive/15 border border-destructive/40 flex flex-col items-center justify-center"
                  >
                    <Square className="w-5 h-5 text-destructive" />
                    <span className="mt-1 font-display font-black text-[9px] tracking-[0.16em] text-destructive">FIN</span>
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>

      {/* Confirmation avant de terminer */}
      <AnimatePresence>
        {confirmFinish && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
            onClick={() => setConfirmFinish(false)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0, scale: 0.97 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 40, opacity: 0, scale: 0.97 }}
              transition={{ ease: [0.34, 1.56, 0.64, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm glass-strong rounded-3xl p-6 shadow-premium mb-[calc(env(safe-area-inset-bottom)+1rem)] sm:mb-0"
            >
              <h3 className="font-display font-black text-xl text-foreground text-center">Terminer la course ?</h3>
              <p className="text-sm text-muted-foreground text-center mt-2">
                {distance.toFixed(2)} km en {formatTime(seconds)}. Cette action est définitive.
              </p>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setConfirmFinish(false)}
                  className="flex-1 rounded-2xl bg-foreground/[0.06] border border-foreground/10 py-3 font-display font-bold text-foreground"
                >
                  Continuer
                </button>
                <button
                  onClick={() => { setConfirmFinish(false); handleFinish(); }}
                  className="flex-1 rounded-2xl bg-destructive py-3 font-display font-bold text-destructive-foreground"
                >
                  Terminer
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
