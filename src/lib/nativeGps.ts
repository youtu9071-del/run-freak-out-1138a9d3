import { Capacitor, registerPlugin } from "@capacitor/core";
import { advanceGps, newGpsState, validFix, type RunPoint } from "@/lib/gpsEngine";
import type { GpsPoint } from "@/lib/anticheat";

export interface NativeFix extends GpsPoint { breakBefore?: boolean }
export interface NativeRun { runId: string; userId: string; active: boolean; points: NativeFix[] }
interface NativeGpsPlugin {
  start(options: { runId: string; userId: string }): Promise<void>;
  pause(options: { runId: string }): Promise<void>;
  read(options: { runId: string; userId: string }): Promise<NativeRun>;
  finish(options: { runId: string }): Promise<void>;
  clear(options: { runId: string; userId: string }): Promise<void>;
  batteryStatus(): Promise<{ unrestricted: boolean }>;
  openBatterySettings(): Promise<void>;
}
export const NativeGps = registerPlugin<NativeGpsPlugin>("FreakGps");
export const isAndroidGps = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";

/** Replay the native durable raw log using the very same GPS accounting as web runs.
 * Replacing the computed total (not adding it) makes repeated recovery idempotent. */
export function replayNativeFixes(fixes: NativeFix[]) {
  let engine = newGpsState();
  let distance = 0;
  const trace: RunPoint[] = [];
  const raw: GpsPoint[] = [];
  let lastTimestamp = 0;
  for (const fix of fixes) {
    if (!validFix(fix) || fix.timestamp <= lastTimestamp) continue;
    lastTimestamp = fix.timestamp;
    if (fix.breakBefore) engine = newGpsState();
    raw.push(fix);
    const next = advanceGps(engine, fix);
    distance += next.distance;
    trace.push(...next.points);
  }
  return { engine, distance, trace, raw };
}