import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useSavedOffer } from "@/hooks/use-saved-offer";

const mocks = vi.hoisted(() => ({
  ensure: vi.fn(),
  read: vi.fn(),
  write: vi.fn(),
}));
vi.mock("@/components/access-provider", () => ({ useAccess: () => ({ user: null, ready: true }) }));
vi.mock("@/lib/anonymous-access", () => ({ ensureDeviceAccount: mocks.ensure }));
vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));
vi.mock("@/lib/saved-offers.functions", () => ({ getSavedOffer: "read", setSavedOffer: "write" }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: string) => fn === "write" ? mocks.write : mocks.read }));

function Harness() {
  const offer = useSavedOffer(111);
  return <button disabled={offer.busy} onClick={offer.toggle}>{offer.saved ? "Guardada" : "Guardar"}</button>;
}

describe("first anonymous saved offer", () => {
  it("creates the device account and completes the first save", async () => {
    mocks.ensure.mockResolvedValue({ id: "anonymous-device", is_anonymous: true });
    mocks.write.mockResolvedValue({ saved: true });
    const queryClient = new QueryClient();
    render(<QueryClientProvider client={queryClient}><Harness /></QueryClientProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(mocks.write).toHaveBeenCalledWith({ data: { jobId: 111, saved: true } }));
    expect(mocks.ensure).toHaveBeenCalledOnce();
  });
});
