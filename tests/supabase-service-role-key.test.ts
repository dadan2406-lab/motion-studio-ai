import { describe, expect, it, vi } from "vitest";
import { validateServiceRoleKeyForProject } from "../lib/supabase/service-role-key";

const stagingUrl = "https://kvzeypwbwouszeglqftu.supabase.co";
const productionUrl = "https://fkthasvwlcylsvynjeda.supabase.co";

function legacyJwt(claims: Record<string, unknown>) {
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `header.${payload}.signature`;
}

describe("validateServiceRoleKeyForProject", () => {
  it("accepts a legacy service role JWT bound to the staging URL", async () => {
    const fetcher = vi.fn<typeof fetch>();

    await expect(
      validateServiceRoleKeyForProject(
        stagingUrl,
        legacyJwt({ role: "service_role", ref: "kvzeypwbwouszeglqftu" }),
        fetcher,
      ),
    ).resolves.toEqual({
      valid: true,
      keyType: "legacy",
      projectRef: "kvzeypwbwouszeglqftu",
    });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects a staging JWT paired with the production URL", async () => {
    const result = await validateServiceRoleKeyForProject(
      productionUrl,
      legacyJwt({ role: "service_role", ref: "kvzeypwbwouszeglqftu" }),
    );

    expect(result).toEqual({ valid: false, reason: "project_mismatch" });
  });

  it("rejects a JWT without a role claim", async () => {
    const result = await validateServiceRoleKeyForProject(
      stagingUrl,
      legacyJwt({ ref: "kvzeypwbwouszeglqftu" }),
    );

    expect(result).toEqual({ valid: false, reason: "missing_role" });
  });

  it("rejects a JWT without a project reference", async () => {
    const result = await validateServiceRoleKeyForProject(
      stagingUrl,
      legacyJwt({ role: "service_role" }),
    );

    expect(result).toEqual({ valid: false, reason: "missing_ref" });
  });

  it("rejects a JWT with a different project reference", async () => {
    const result = await validateServiceRoleKeyForProject(
      stagingUrl,
      legacyJwt({ role: "service_role", ref: "fkthasvwlcylsvynjeda" }),
    );

    expect(result).toEqual({ valid: false, reason: "project_mismatch" });
  });

  it("verifies an opaque Secret Key against the target project's REST endpoint", async () => {
    const key = "sb_secret_test_only";
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(null, { status: 200 }),
    );

    await expect(
      validateServiceRoleKeyForProject(stagingUrl, key, fetcher),
    ).resolves.toEqual({
      valid: true,
      keyType: "secret",
      projectRef: "kvzeypwbwouszeglqftu",
    });
    expect(fetcher).toHaveBeenCalledWith(
      `${stagingUrl}/rest/v1/`,
      expect.objectContaining({
        method: "GET",
        headers: {
          apikey: key,
          Accept: "application/openapi+json",
        },
        cache: "no-store",
      }),
    );
  });

  it("rejects an opaque Secret Key not accepted by the target project", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(null, { status: 401 }),
    );

    const result = await validateServiceRoleKeyForProject(
      stagingUrl,
      "sb_secret_invalid",
      fetcher,
    );

    expect(result).toEqual({ valid: false, reason: "key_rejected" });
  });

  it("fails closed when the target project cannot verify the Secret Key", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(null, { status: 503 }),
    );

    const result = await validateServiceRoleKeyForProject(
      stagingUrl,
      "sb_secret_test_only",
      fetcher,
    );

    expect(result).toEqual({
      valid: false,
      reason: "verification_failed",
    });
  });

  it("fails closed on a network error", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new TypeError("network unavailable"));

    const result = await validateServiceRoleKeyForProject(
      stagingUrl,
      "sb_secret_test_only",
      fetcher,
    );

    expect(result).toEqual({ valid: false, reason: "network_error" });
  });

  it("rejects URLs that are not a Supabase project HTTPS URL", async () => {
    const fetcher = vi.fn<typeof fetch>();

    const result = await validateServiceRoleKeyForProject(
      "http://localhost:54321",
      "sb_secret_test_only",
      fetcher,
    );

    expect(result).toEqual({ valid: false, reason: "invalid_url" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
