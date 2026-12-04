import { describe, expect, it } from "vitest";
import { replayNativeFixes, type NativeFix } from "@/lib/nativeGps";
import { calculateFP } from "@/lib/freakPoints";

const fix = (x: number, y: number, t: number, breakBefore = false): NativeFix => ({
  lat: y / 111195, lng: x / 111195, timestamp: 100000 + t * 1000, accuracy: 2, breakBefore,
});
describe("native durable GPS recovery", () => {
  it("recovers a saved turn using all fixes, without cutting the corner", () => {
    const run = replayNativeFixes([fix(0,0,0),fix(4,0,2),fix(4,4,4)]);
    expect(run.distance * 1000).toBeCloseTo(8,2);
    expect(run.trace.filter(p => p.duelCounted)).toHaveLength(2);
  });
  it("is identical on repeated recovery and ignores duplicate/inverse timestamps", () => {
    const fixes = [fix(0,0,0),fix(4,0,2),fix(4,0,2),fix(1000,0,1),fix(8,0,4)];
    const a = replayNativeFixes(fixes);
    const b = replayNativeFixes(fixes);
    expect(a.distance * 1000).toBeCloseTo(8,2);
    expect(b.distance).toBe(a.distance);
    expect(b.raw).toHaveLength(3);
  });
  it("never counts the route during a pause or an unrecorded background gap", () => {
    expect(replayNativeFixes([fix(0,0,0),fix(4,0,2),fix(100,0,4,true),fix(104,0,6)]).distance*1000).toBeCloseTo(8,2);
    expect(replayNativeFixes([fix(0,0,0),fix(100,0,120),fix(104,0,122)]).distance*1000).toBeCloseTo(4,2);
  });
  it("rejects an isolated teleport but retains subsequent real movement", () => {
    expect(replayNativeFixes([fix(0,0,0),fix(2000,0,1),fix(4,0,2)]).distance*1000).toBeCloseTo(4,2);
  });
  it("preserves the existing distance-only FP rule", () => {
    const km = replayNativeFixes([fix(0,0,0),fix(4,0,2)]).distance;
    expect(calculateFP(km,1000).fpFromSteps).toBe(0);
    expect(calculateFP(6.2,7750).totalFp).toBe(3.1);
  });
});