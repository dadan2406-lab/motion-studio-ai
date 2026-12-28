import { AuthSessionMissingError } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "../proxy";

const mocks = vi.hoisted(() => ({
  createServerClient: vi.fn(),
  getSupabaseConfig: vi.fn(),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: mocks.createServerClient,
}));

vi.mock("@/lib/supabase/config", () => ({
  getSupabaseConfig: mocks.getSupabaseConfig,
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Supabase proxy authentication", () => {
  it("continues to the route when getClaims reports a missing session", async () => {
    mocks.getSupabaseConfig.mockReturnValue({
      url: "https://example.supabase.co",
      anonKey: "mock-anon-key",
    });
    mocks.createServerClient.mockReturnValue({
      auth: {
        getClaims: vi
          .fn()
          .mockResolvedValue({ data: null, error: new AuthSessionMissingError() }),
      },
    });

    const response = await proxy(
      new NextRequest("http://localhost/api/storyboard"),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("returns an explicit server error when Supabase configuration is unavailable", async () => {
    mocks.getSupabaseConfig.mockImplementation(() => {
      throw new Error("Supabase belum dikonfigurasi.");
    });

    const response = await proxy(
      new NextRequest("http://localhost/api/storyboard"),
    );

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Layanan autentikasi server tidak tersedia.",
    });
    expect(mocks.createServerClient).not.toHaveBeenCalled();
  });
});
