import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/midtrans/webhook/route";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  validateServiceRoleKeyForProject: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: mocks.createClient,
}));

vi.mock("@/lib/supabase/service-role-key", () => ({
  validateServiceRoleKeyForProject: mocks.validateServiceRoleKeyForProject,
}));

const signatureSecret = "test-only-signature-secret";
const stagingUrl = "https://staging-test.supabase.co";
const serviceRoleKey = "test-only-service-role-key";

type Notification = {
  order_id: string;
  status_code: string;
  gross_amount: string;
  transaction_status: string;
  signature_key: string;
  fraud_status?: string;
};

type SupabaseOptions = {
  payment?: { user_id: string; amount: number } | null;
  lookupError?: { code: string } | null;
  paymentUpdateError?: { code: string } | null;
  subscriptionError?: { code: string } | null;
};

function createNotification(
  overrides: Partial<Omit<Notification, "signature_key">> = {},
): Notification {
  const fields = {
    order_id: "test-order-1",
    status_code: "200",
    gross_amount: "99000.00",
    transaction_status: "pending",
    ...overrides,
  };

  return {
    ...fields,
    signature_key: createHash("sha512")
      .update(
        `${fields.order_id}${fields.status_code}${fields.gross_amount}${signatureSecret}`,
      )
      .digest("hex"),
  };
}

function createRequest(payload: unknown) {
  return new Request("http://localhost/api/midtrans/webhook", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

function setupSupabase({
  payment = { user_id: "test-user-1", amount: 99000 },
  lookupError = null,
  paymentUpdateError = null,
  subscriptionError = null,
}: SupabaseOptions = {}) {
  const paymentUpdates: Array<{ status: string }> = [];
  const subscriptionUpserts: Array<Record<string, unknown>> = [];

  const lookupQuery = {
    eq: vi.fn(() => lookupQuery),
    maybeSingle: vi.fn(async () => ({ data: payment, error: lookupError })),
  };
  const updateQuery = {
    eq: vi.fn(() => updateQuery),
    neq: vi.fn(async () => ({ error: paymentUpdateError })),
    not: vi.fn(async () => ({ error: paymentUpdateError })),
  };
  const paymentLogs = {
    select: vi.fn(() => lookupQuery),
    update: vi.fn((values: { status: string }) => {
      paymentUpdates.push(values);
      return updateQuery;
    }),
  };
  const subscriptions = {
    upsert: vi.fn(async (values: Record<string, unknown>) => {
      subscriptionUpserts.push(values);
      return { error: subscriptionError };
    }),
  };
  const client = {
    from: vi.fn((table: string) =>
      table === "payment_logs" ? paymentLogs : subscriptions,
    ),
  };

  mocks.createClient.mockReturnValue(client);
  mocks.validateServiceRoleKeyForProject.mockResolvedValue({
    valid: true,
    keyType: "legacy",
    projectRef: "staging-test",
  });

  return { client, paymentUpdates, subscriptionUpserts };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("MIDTRANS_SIGNATURE_SECRET_KEY", signatureSecret);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", stagingUrl);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", serviceRoleKey);
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  setupSupabase();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("Midtrans webhook", () => {
  it("accepts a valid signature", async () => {
    const response = await POST(createRequest(createNotification()));

    expect(response.status).toBe(200);
    expect(mocks.validateServiceRoleKeyForProject).toHaveBeenCalledWith(
      stagingUrl,
      serviceRoleKey,
    );
  });

  it("rejects an invalid signature before accessing Supabase", async () => {
    const notification = {
      ...createNotification(),
      signature_key: "0".repeat(128),
    };

    const response = await POST(createRequest(notification));

    expect(response.status).toBe(401);
    expect(mocks.validateServiceRoleKeyForProject).not.toHaveBeenCalled();
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("returns not found when the order ID is unknown", async () => {
    const { paymentUpdates, subscriptionUpserts } = setupSupabase({
      payment: null,
    });

    const response = await POST(
      createRequest(createNotification({ transaction_status: "settlement" })),
    );

    expect(response.status).toBe(404);
    expect(paymentUpdates).toHaveLength(0);
    expect(subscriptionUpserts).toHaveLength(0);
  });

  it("returns not found when the amount does not match the payment log", async () => {
    const { paymentUpdates, subscriptionUpserts } = setupSupabase({
      payment: { user_id: "test-user-1", amount: 99001 },
    });

    const response = await POST(
      createRequest(createNotification({ transaction_status: "settlement" })),
    );

    expect(response.status).toBe(404);
    expect(paymentUpdates).toHaveLength(0);
    expect(subscriptionUpserts).toHaveLength(0);
  });

  it("activates Pro for an accepted settlement notification", async () => {
    const { subscriptionUpserts } = setupSupabase();

    const response = await POST(
      createRequest(
        createNotification({
          transaction_status: "settlement",
          fraud_status: "accept",
        }),
      ),
    );

    expect(response.status).toBe(200);
    expect(subscriptionUpserts).toEqual([
      { user_id: "test-user-1", plan: "pro", status: "active" },
    ]);
  });

  it("allows settlement notifications without a fraud status", async () => {
    const { subscriptionUpserts } = setupSupabase();

    const response = await POST(
      createRequest(createNotification({ transaction_status: "settlement" })),
    );

    expect(response.status).toBe(200);
    expect(subscriptionUpserts).toHaveLength(1);
  });

  it("does not activate Pro for a rejected settlement notification", async () => {
    const { subscriptionUpserts } = setupSupabase();

    const response = await POST(
      createRequest(
        createNotification({
          transaction_status: "settlement",
          fraud_status: "deny",
        }),
      ),
    );

    expect(response.status).toBe(200);
    expect(subscriptionUpserts).toHaveLength(0);
  });

  it("activates Pro for capture only when fraud status is accepted", async () => {
    const { subscriptionUpserts } = setupSupabase();

    const response = await POST(
      createRequest(
        createNotification({
          transaction_status: "capture",
          fraud_status: "accept",
        }),
      ),
    );

    expect(response.status).toBe(200);
    expect(subscriptionUpserts).toEqual([
      { user_id: "test-user-1", plan: "pro", status: "active" },
    ]);
  });

  it("does not activate Pro for a rejected capture notification", async () => {
    const { subscriptionUpserts } = setupSupabase();

    const response = await POST(
      createRequest(
        createNotification({
          transaction_status: "capture",
          fraud_status: "deny",
        }),
      ),
    );

    expect(response.status).toBe(200);
    expect(subscriptionUpserts).toHaveLength(0);
  });

  it("handles duplicate settlement notifications idempotently", async () => {
    const { subscriptionUpserts } = setupSupabase();
    const request = createRequest(
      createNotification({
        transaction_status: "settlement",
        fraud_status: "accept",
      }),
    );

    const firstResponse = await POST(request.clone());
    const duplicateResponse = await POST(request.clone());

    expect(firstResponse.status).toBe(200);
    expect(duplicateResponse.status).toBe(200);
    expect(subscriptionUpserts).toEqual([
      { user_id: "test-user-1", plan: "pro", status: "active" },
      { user_id: "test-user-1", plan: "pro", status: "active" },
    ]);
  });

  it("returns a server error when the payment lookup fails", async () => {
    const { paymentUpdates, subscriptionUpserts } = setupSupabase({
      lookupError: { code: "TEST_DB_ERROR" },
    });

    const response = await POST(createRequest(createNotification()));

    expect(response.status).toBe(500);
    expect(paymentUpdates).toHaveLength(0);
    expect(subscriptionUpserts).toHaveLength(0);
  });
});
