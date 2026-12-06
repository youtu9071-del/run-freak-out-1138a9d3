import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAdminChallengeCount } from "@/lib/adminChallengeCount";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));

describe("admin challenge total", () => {
  beforeEach(() => vi.clearAllMocks());

  it("counts the 19 existing duels even when there are no team challenges", async () => {
    rpc.mockResolvedValue({ data: 19, error: null });
    expect(await getAdminChallengeCount()).toBe(19);
    expect(rpc).toHaveBeenCalledWith("admin_challenge_count");
  });

  it("adds team challenges and duels without limiting the total to a page", async () => {
    rpc.mockResolvedValue({ data: 223, error: null });
    expect(await getAdminChallengeCount()).toBe(223);
  });

  it("returns zero only for genuinely empty tables", async () => {
    rpc.mockResolvedValue({ data: 0, error: null });
    expect(await getAdminChallengeCount()).toBe(0);
  });

  it("does not disguise a failed count as zero", async () => {
    const error = new Error("Access denied");
    rpc.mockResolvedValue({ data: null, error });
    await expect(getAdminChallengeCount()).rejects.toThrow("Access denied");
  });

  it("rejects a missing count rather than displaying a partial total", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(getAdminChallengeCount()).rejects.toThrow("Compteur des défis indisponible");
  });
});