import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/midtrans/create-transaction/route";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  paymentLogInsert: vi.fn(),
  midtransFetch: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

const stagingNotificationUrl =
  "https://motion-studio-ai-git-staging-dadan5.vercel.app/api/midtrans/webhook";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("MIDTRANS_SERVER_KEY", "test-only-server-key");
  vi.stubEnv("MIDTRANS_NOTIFICATION_URL", stagingNotificationUrl);
  vi.stubGlobal("fetch", mocks.midtransFetch);

  mocks.paymentLogInsert.mockResolvedValue({ error: null });
  mocks.createClient.mockResolvedValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: "test-user-1", email: "user@example.com" } },
        error: null,
      }),
    },
    from: vi.fn(() => ({ insert: mocks.paymentLogInsert })),
  });
  mocks.midtransFetch.mockResolvedValue(
    Response.json({ token: "test-snap-token" }),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Midtrans create transaction", () => {
  it("sends the validated Staging URL in the override header", async () => {
    const response = await POST();

    expect(response.status).toBe(200);
    expect(mocks.paymentLogInsert).toHaveBeenCalledOnce();
    expect(mocks.midtransFetch).toHaveBeenCalledOnce();
    const [, options] = mocks.midtransFetch.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(new Headers(options.headers).get("X-Override-Notification")).toBe(
      stagingNotificationUrl,
    );
  });

  it("does not create a payment log when the Staging URL is unset", async () => {
    vi.stubEnv("MIDTRANS_NOTIFICATION_URL", undefined);

    const response = await POST();

    expect(response.status).toBe(500);
    expect(mocks.paymentLogInsert).not.toHaveBeenCalled();
    expect(mocks.midtransFetch).not.toHaveBeenCalled();
  });
});
