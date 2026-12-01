import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Swords, Lock, Timer, Trophy, Play, CheckCircle2, Handshake } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { DUEL_CONTEXT_KEY, pendingDuels, syncDuels } from "@/lib/duelSync";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { duelAttemptState } from "@/lib/duelPresentation";

interface Duel {
  id: string;
  challenger_id: string;
  challenged_id: string;
  distance_km: number;
  status: string;
  stake_fp: number;
  coffre_amount: number;
  coffre_fee: number;
  winner_id: string | null;
  winner_reward: number;
  duel_ends_at: string | null;
  accepted_at: string | null;
  opponent: { username: string; avatar_url: string | null } | null;
  mine?: { distance_km: number; duration_seconds: number; attempt_status: string; completed: boolean } | null;
  theirs?: { distance_km: number; duration_seconds: number; attempt_status: string; completed: boolean } | null;
}

function useCountdown(target?: string | null) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  if (!target) return null;
  const diff = new Date(target).getTime() - now;
  if (diff <= 0) return "00h 00min 00s";
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}min ${String(s).padStart(2, "0")}s`;
}

function Countdown({ target }: { target?: string | null }) {
  const label = useCountdown(target);
  if (!label) return null;
  return (
    <span className="font-display font-black tabular-nums text-accent">{label}</span>
  );
}

export default function DuelsPanel() {
  const { user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [duels, setDuels] = useState<Duel[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDuel, setConfirmDuel] = useState<Duel | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    await supabase.rpc("expire_duels" as any);
    const { data } = await supabase
      .from("challenge_invites")
      .select("*")
      .or(`challenger_id.eq.${user.id},challenged_id.eq.${user.id}`)
      .in("status", ["pending", "accepted", "completed"])
      .limit(20)
      .order("created_at", { ascending: false });

    const rows = (data || []) as any[];
    const enriched: Duel[] = await Promise.all(
      rows.map(async (d) => {
        const opponentId = d.challenger_id === user.id ? d.challenged_id : d.challenger_id;
        const { data: prof } = await supabase
          .from("profiles")
          .select("username, avatar_url")
          .eq("user_id", opponentId)
          .maybeSingle();
        const { data: parts } = await supabase
          .from("duel_participations" as any)
          .select("user_id, distance_km, duration_seconds, attempt_status, completed")
          .eq("invite_id", d.id);
        const list = (parts || []) as any[];
        return {
          ...d,
          opponent: prof as any,
          mine: list.find((p) => p.user_id === user.id) || null,
          theirs: list.find((p) => p.user_id === opponentId) || null,
        };
      })
    );
    setDuels(enriched);
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!user) return;
    const update = () => { void load(); };
    const reconnect = async () => { await syncDuels(user.id); await load(); };
    const timer = window.setInterval(update, 10000);
    window.addEventListener("focus", reconnect);
    window.addEventListener("online", reconnect);
    window.addEventListener("duel-results-updated", update);
    window.addEventListener("duel-sync", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", reconnect);
      window.removeEventListener("online", reconnect);
      window.removeEventListener("duel-results-updated", update);
      window.removeEventListener("duel-sync", update);
    };
  }, [load, user?.id]);

  const respond = async (id: string, accept: boolean) => {
    setBusy(id);
    const { error } = await supabase.rpc(
      accept ? ("accept_duel_invite" as any) : ("refuse_duel_invite" as any),
      { p_invite_id: id }
    );
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    toast.success(accept ? "Duel accepté ! 72 h démarrées ⚔️" : "Défi refusé");
    refreshProfile();
    load();
  };

  const runDuel = async (d: Duel) => {
    setBusy(d.id);
    const { error } = await supabase.rpc("start_duel_attempt" as any, { p_invite_id: d.id });
    setBusy(null);
    setConfirmDuel(null);
    if (error) { toast.error(error.message); load(); return; }
    sessionStorage.setItem("active_duel", JSON.stringify({ id: d.id, distance: d.distance_km }));
    localStorage.setItem(DUEL_CONTEXT_KEY, JSON.stringify({ id: d.id, distance: d.distance_km, userId: user?.id }));
    toast.success(`Cours ${d.distance_km} km pour ce duel 🔥`);
    navigate("/activity");
  };

  if (loading || duels.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 px-1">
        <Swords className="w-4 h-4 text-accent" />
        <h2 className="font-display font-black text-sm tracking-wide">DUELS 1V1</h2>
        <span className="ml-auto text-[10px] uppercase tracking-widest text-muted-foreground">
          Mise 5 FP · Coffre 10 FP
        </span>
      </div>

      <AnimatePresence>
        {duels.map((d, i) => {
          const isChallenger = d.challenger_id === user?.id;
          const pending = d.status === "pending";
          const waitingMe = pending && !isChallenger;
          const payout = Math.max(Number(d.coffre_amount || 10) - Number(d.coffre_fee || 1), 0);

          return (
            <motion.div
              key={d.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ delay: i * 0.05 }}
              className="relative overflow-hidden rounded-3xl border border-accent/20 bg-card/70 backdrop-blur-xl p-4"
            >
              <div className="pointer-events-none absolute -top-16 -right-16 w-44 h-44 rounded-full bg-accent/10 blur-3xl" />

              <div className="relative flex items-center gap-3">
                <Avatar aria-hidden="true" className="w-12 h-12 rounded-2xl border border-border bg-secondary">
                  <AvatarImage src={d.opponent?.avatar_url || undefined} alt="" className="object-cover" />
                  <AvatarFallback className="rounded-2xl bg-secondary">
                    <Swords className="w-5 h-5 text-muted-foreground" />
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="font-display font-bold text-sm truncate">
                    vs {d.opponent?.username || "Adversaire"}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {d.distance_km} km · {pending ? (isChallenger ? "En attente de réponse" : "Défi reçu") : d.status === "completed" ? "Duel terminé" : "Duel en cours"}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="flex items-center gap-1 justify-end text-[10px] text-muted-foreground uppercase tracking-wide">
                    <Lock className="w-3 h-3" /> Coffre
                  </div>
                  <p className="font-display font-black text-primary">{Number(d.coffre_amount || 0).toFixed(0)} FP</p>
                </div>
              </div>

              {/* Compte à rebours */}
              {d.status === "accepted" && d.duel_ends_at && (
                <div className="relative mt-3 rounded-2xl bg-background/50 border border-border px-3 py-2 flex items-center gap-2">
                  <Timer className="w-4 h-4 text-accent" />
                  <span className="text-[11px] text-muted-foreground">Temps restant</span>
                  <span className="ml-auto text-sm"><Countdown target={d.duel_ends_at} /></span>
                </div>
              )}

              {/* Participations */}
              {(d.status === "accepted" || d.status === "completed") && (
                <div className="relative mt-3 grid grid-cols-2 gap-2">
                  <div className="min-w-0 rounded-2xl bg-primary/[0.07] border border-primary/20 px-3 py-2">
                    <p className="text-[9px] uppercase tracking-wide text-muted-foreground">Toi</p>
                    <p className="font-display font-bold text-sm break-words">{profile?.username || "Toi"}</p>
                    <ParticipantResult participation={d.mine} queued={pendingDuels().some(p => p.inviteId === d.id && p.userId === user?.id)} duelStatus={d.status} />
                  </div>
                  <div className="min-w-0 rounded-2xl bg-secondary/60 border border-border px-3 py-2">
                    <p className="text-[9px] uppercase tracking-wide text-muted-foreground">Adversaire</p>
                    <p className="font-display font-bold text-sm break-words">{d.opponent?.username || "Adversaire"}</p>
                    <ParticipantResult participation={d.theirs} duelStatus={d.status} />
                  </div>
                </div>
              )}

              <div className="relative mt-3 flex items-center gap-2 text-[10px] text-muted-foreground">
                <Trophy className="w-3.5 h-3.5 text-accent" />
                {d.status === "completed" ? (
                  <span>{d.winner_id ? (d.winner_id === user?.id ? `Victoire · ${Number(d.winner_reward)} FP gagnés` : "Défaite") : "Match nul · mises remboursées"}</span>
                ) : (
                  <>
                    Récompense potentielle <span className="text-accent font-bold">{payout} FP</span>
                    <span className="opacity-60">· frais {Number(d.coffre_fee || 1)} FP</span>
                  </>
                )}
              </div>

              {/* Actions */}
              <div className="relative mt-3 flex gap-2">
                {waitingMe && (
                  <>
                    <button
                      disabled={busy === d.id}
                      onClick={() => respond(d.id, true)}
                      className="flex-1 rounded-2xl gradient-primary py-3 font-display font-bold text-sm text-primary-foreground neon-glow disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      <Handshake className="w-4 h-4" /> ACCEPTER · 5 FP
                    </button>
                    <button
                      disabled={busy === d.id}
                      onClick={() => respond(d.id, false)}
                      className="rounded-2xl px-4 py-3 bg-secondary text-secondary-foreground font-bold text-sm disabled:opacity-50"
                    >
                      Refuser
                    </button>
                  </>
                )}
                {pending && isChallenger && (
                  <p className="text-[11px] text-muted-foreground italic">
                    Tes 5 FP sont bloqués. Ils te seront rendus en cas de refus ou d'expiration.
                  </p>
                )}
                {d.status === "accepted" && (
                  d.mine ? (
                    <div className="flex-1 rounded-2xl bg-primary/10 border border-primary/25 py-3 flex items-center justify-center gap-2 text-primary font-bold text-sm">
                      <CheckCircle2 className="w-4 h-4" /> {pendingDuels().some(p => p.inviteId === d.id && p.userId === user?.id) ? "Terminé · synchronisation en attente" : d.mine.attempt_status === "in_progress" ? "Tentative en cours" : "Terminé"}
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmDuel(d)}
                      className="flex-1 rounded-2xl gradient-accent py-3 font-display font-bold text-sm text-accent-foreground accent-glow flex items-center justify-center gap-2"
                    >
                      <Play className="w-4 h-4" /> COURIR MON DUEL
                    </button>
                  )
                )}
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>

      {confirmDuel && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setConfirmDuel(null)}>
          <div className="w-full max-w-sm rounded-3xl border border-accent/30 bg-card p-5" onClick={(e) => e.stopPropagation()}>
            <p className="font-display font-black text-base mb-2">⚠️ Attention : cette course est votre unique tentative.</p>
            <p className="text-sm text-muted-foreground mb-5">
              Une fois la course lancée, vous ne pourrez plus recommencer ni effectuer une deuxième course pour ce défi.
            </p>
            <div className="flex gap-2">
              <button onClick={() => setConfirmDuel(null)} className="flex-1 rounded-2xl bg-secondary py-3 font-bold text-sm">Annuler</button>
              <button disabled={busy === confirmDuel.id} onClick={() => runDuel(confirmDuel)}
                className="flex-1 rounded-2xl gradient-accent py-3 font-display font-bold text-sm text-accent-foreground disabled:opacity-50">
                Lancer ma course
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ParticipantResult({ participation: p, queued = false, duelStatus }: { participation?: Duel["mine"]; queued?: boolean; duelStatus: string }) {
  const state = duelAttemptState(p, duelStatus, queued);
  const terminal = state === "finished" || state === "closed_unfinished";
  if (!terminal) {
    return <p className="mt-1 text-xs text-muted-foreground break-words">{partLabel(p, queued, duelStatus)}</p>;
  }
  // Only persisted finished attempts have reliable comparative metrics.
  const distance = state === "finished" && p?.distance_km != null && Number.isFinite(Number(p.distance_km))
    ? `${Number(p.distance_km).toFixed(2)} km` : "Non enregistrée";
  const seconds = state === "finished" && p?.duration_seconds != null && Number.isFinite(Number(p.duration_seconds))
    ? Math.max(0, Math.round(Number(p.duration_seconds))) : null;
  const time = seconds === null ? "Non enregistré" : `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, "0")} s`;
  return (
    <div className="mt-1 space-y-2">
      <p className="text-xs font-semibold text-primary">Terminé</p>
      <dl className="space-y-2">
        <div>
          <dt className="text-[10px] text-muted-foreground">Distance retenue</dt>
          <dd className="font-display font-bold text-sm tabular-nums break-words">{distance}</dd>
        </div>
        <div>
          <dt className="text-[10px] text-muted-foreground">Temps réalisé</dt>
          <dd className="font-display font-bold text-sm tabular-nums break-words">{time}</dd>
        </div>
      </dl>
      <p className="text-[10px] text-muted-foreground">{p?.completed ? "Distance atteinte" : "Distance non atteinte"}</p>
    </div>
  );
}

export function partLabel(p?: Duel["mine"], queued = false, duelStatus = "accepted") {
  const state = duelAttemptState(p, duelStatus, queued);
  if (state === "closed_unfinished") return "Terminé · Distance non atteinte";
  if (state === "sync_pending") return "Terminé · synchronisation en attente";
  if (state === "not_started" || !p) return "Pas encore participé";
  if (state === "in_progress") return "Tentative en cours";
  const s = Math.max(0, Math.round(Number(p.duration_seconds)));
  const time = `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s`;
  return `Terminé · ${Number(p.distance_km).toFixed(2)} km · ${time} · ${p.completed ? "Distance atteinte" : "Non atteinte"}`;
}
