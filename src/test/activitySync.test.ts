import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ insert: vi.fn(), rpc: vi.fn(), part: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  rpc: mocks.rpc,
  from: () => ({ insert: mocks.insert, select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: mocks.part }), maybeSingle: mocks.part }) }) }),
} }));
import { queueActivity, syncActivities, pendingActivities } from "@/lib/activitySync";
import { queueDuel, syncDuels, pendingDuels, syncDuelsBeforeExpiry } from "@/lib/duelSync";

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); vi.clearAllMocks(); });
describe("durable activity outboxes", () => {
  it("retries a normal offline run with the same unique ID", async () => {
    queueActivity({ id: "a", user_id: "u", distance_km: 6.2 });
    queueActivity({ id: "a", user_id: "u", distance_km: 6.2 });
    mocks.insert.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ error: null });
    await syncActivities("u"); expect(pendingActivities()).toHaveLength(1);
    await syncActivities("u"); expect(pendingActivities()).toHaveLength(0);
    expect(mocks.insert.mock.calls.map(c => c[0].id)).toEqual(["a", "a"]);
  });
  it("keeps a duel run on RPC failure and acknowledges only the linked ID", async () => {
    queueDuel({ inviteId: "d", activityId: "a", userId: "u", startedAt: 1, run: { distance_km: 6.2 } });
    mocks.rpc.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ error: null });
    await syncDuels("u"); expect(pendingDuels()).toHaveLength(1);
    mocks.part.mockResolvedValueOnce({ data: { activity_id: "wrong", attempt_status: "finished" } });
    await syncDuels("u"); expect(pendingDuels()).toHaveLength(1);
    mocks.part.mockResolvedValueOnce({ data: { activity_id: "a", attempt_status: "finished" } });
    await syncDuels("u"); expect(pendingDuels()).toHaveLength(0);
  });
  it("never sends a different user's queued activity", async () => {
    queueActivity({ id: "a", user_id: "u" });
    await syncActivities("other"); expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("sends a saved 1V1 run before requesting expiry", async () => {
    queueDuel({ inviteId: "d", activityId: "a", userId: "u", startedAt: 1,
      run: { distance_km: 6.2, created_at: "2026-12-01T23:00:00Z" } });
    mocks.rpc.mockResolvedValue({ error: null });
    mocks.part.mockResolvedValue({ data: { activity_id: "a", attempt_status: "finished" } });
    expect(await syncDuelsBeforeExpiry("u")).toBe(true);
    expect(mocks.rpc.mock.calls.map(call => call[0])).toEqual(["finalize_duel_activity", "expire_duels"]);
    expect(mocks.rpc.mock.calls[0][1].p_run.distance_km).toBe(6.2);
    expect(mocks.rpc.mock.calls[0][1].p_run.created_at).toBe("2026-12-01T23:00:00Z");
  });

  it("does not request expiry while an offline run cannot be sent", async () => {
    queueDuel({ inviteId: "d", activityId: "a", userId: "u", startedAt: 1, run: { distance_km: 5.03 } });
    mocks.rpc.mockRejectedValueOnce(new Error("offline"));
    expect(await syncDuelsBeforeExpiry("u")).toBe(false);
    expect(pendingDuels()).toHaveLength(1);
    expect(mocks.rpc.mock.calls.map(call => call[0])).toEqual(["finalize_duel_activity"]);
  });

  it("does not request expiry before the linked activity is acknowledged", async () => {
    queueDuel({ inviteId: "d", activityId: "a", userId: "u", startedAt: 1, run: { distance_km: 5 } });
    mocks.rpc.mockResolvedValue({ error: null });
    mocks.part.mockResolvedValue({ data: { activity_id: "wrong", attempt_status: "finished" } });
    expect(await syncDuelsBeforeExpiry("u")).toBe(false);
    expect(mocks.rpc.mock.calls.map(call => call[0])).toEqual(["finalize_duel_activity"]);
  });

  it("retries after reconnection then allows expiry without changing the saved UUID", async () => {
    queueDuel({ inviteId: "d", activityId: "a", userId: "u", startedAt: 1, run: { distance_km: 6.2 } });
    mocks.rpc.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ error: null });
    mocks.part.mockResolvedValue({ data: { activity_id: "a", attempt_status: "finished" } });
    expect(await syncDuelsBeforeExpiry("u")).toBe(false);
    expect(await syncDuelsBeforeExpiry("u")).toBe(true);
    expect(mocks.rpc.mock.calls.map(call => call[0])).toEqual(["finalize_duel_activity", "finalize_duel_activity", "expire_duels"]);
    expect(mocks.rpc.mock.calls.slice(0, 2).map(call => call[1].p_activity_id)).toEqual(["a", "a"]);
    expect(pendingDuels()).toHaveLength(0);
  });
});