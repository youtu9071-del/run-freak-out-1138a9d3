import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { isAndroidGps } from "@/lib/nativeGps";

/** Reopen the existing run screen after the Android process/activity is recreated. */
export default function NativeRunRecovery() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const restored = useRef(false);
  useEffect(() => {
    if (!isAndroidGps() || !user || restored.current) return;
    restored.current = true;
    try {
      const saved = JSON.parse(localStorage.getItem("freakout_active_run") || "null");
      if (saved?.userId === user.id && (saved.state === "running" || saved.state === "paused")) {
        navigate("/activity", { replace: true });
      }
    } catch { /* Never read another account's course or replace it with invented data. */ }
  }, [user?.id, navigate]);
  return null;
}