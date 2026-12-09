import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@supabase/supabase-js";

const mocks = vi.hoisted(() => ({ signInAnonymously: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signInAnonymously: mocks.signInAnonymously } } }));
import { ensureDeviceAccount, isAnonymousUser } from "@/lib/anonymous-access";

const anonymous = { id: "device-account", is_anonymous: true } as User;
const registered = { id: "registered-account", is_anonymous: false } as User;

describe("anonymous device account", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.signInAnonymously.mockResolvedValue({ data: { user: anonymous }, error: null });
  });
  it("does not create another account when one already exists", async () => {
    expect(await ensureDeviceAccount(registered)).toBe(registered);
    expect(mocks.signInAnonymously).not.toHaveBeenCalled();
  });
  it("shares one anonymous sign-in between simultaneous first actions", async () => {
    const [first, second] = await Promise.all([ensureDeviceAccount(null), ensureDeviceAccount(null)]);
    expect(first).toBe(anonymous);
    expect(second).toBe(anonymous);
    expect(mocks.signInAnonymously).toHaveBeenCalledOnce();
  });
  it("recognizes anonymous users without treating registered users as anonymous", () => {
    expect(isAnonymousUser(anonymous)).toBe(true);
    expect(isAnonymousUser(registered)).toBe(false);
    expect(isAnonymousUser(null)).toBe(false);
  });
  it("does not report an account when anonymous sign-in fails", async () => {
    mocks.signInAnonymously.mockResolvedValue({ data: { user: null }, error: new Error("disabled") });
    await expect(ensureDeviceAccount(null)).rejects.toThrow("cuenta anónima");
  });
});
