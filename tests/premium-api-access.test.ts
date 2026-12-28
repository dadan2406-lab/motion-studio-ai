import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthSessionMissingError } from "@supabase/supabase-js";
import { GET as exportPdf } from "../app/api/projects/[id]/export-pdf/route";
import { POST as generateVisualPrompt } from "../app/api/projects/[id]/visual-prompt/route";
import { POST as generateStoryboard } from "../app/api/storyboard/route";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  isProUser: vi.fn(),
  createStoryboardPdf: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

vi.mock("@/lib/subscription", () => ({
  isProUser: mocks.isProUser,
}));

vi.mock("@/lib/storyboard-pdf", () => ({
  createStoryboardPdf: mocks.createStoryboardPdf,
}));

const projectId = "project-1";
const userId = "user-1";
const apiKey = "mock-openai-key";
const scenes = [
  { scene: 1, title: "Pembuka", description: "Adegan pembuka." },
  { scene: 2, title: "Pengembangan", description: "Adegan tengah." },
  { scene: 3, title: "Penutup", description: "Adegan akhir." },
];

type MockOptions = {
  user: { id: string } | null;
  isPro: boolean;
  project?: Record<string, unknown> | null;
  userError?: Error | null;
};

function mockRequest(method: "GET" | "POST", body?: unknown) {
  return new Request("http://localhost/api/test", {
    method,
    ...(body === undefined
      ? {}
      : {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
  });
}

function setupMocks({
  user,
  isPro,
  userError = user ? null : new AuthSessionMissingError(),
  project = {
    id: projectId,
    title: "Project",
    prompt: "Prompt",
    storyboard: scenes,
  },
}: MockOptions) {
  const updates: unknown[] = [];
  const filters: Array<[string, string]> = [];
  const query = {
    select: () => query,
    update: (values: unknown) => {
      updates.push(values);
      return query;
    },
    eq: (column: string, value: string) => {
      filters.push([column, value]);
      return query;
    },
    maybeSingle: async () => ({ data: project, error: null }),
  };
  const client = {
    auth: {
      getUser: async () => ({ data: { user }, error: userError }),
    },
    from: () => query,
  };

  mocks.createClient.mockResolvedValue(client);
  mocks.isProUser.mockResolvedValue(isPro);
  mocks.createStoryboardPdf.mockResolvedValue({
    blob: new Blob(["mock pdf"], { type: "application/pdf" }),
    filename: "storyboard.pdf",
  });

  return { updates, filters };
}

const endpointCases = [
  {
    name: "AI Storyboard",
    invoke: () =>
      generateStoryboard(
        mockRequest("POST", { projectId, title: "Project", prompt: "Prompt" }),
      ),
  },
  {
    name: "Visual Prompt Generator",
    invoke: () =>
      generateVisualPrompt(
        mockRequest("POST", { scene: 1 }),
        { params: Promise.resolve({ id: projectId }) },
      ),
  },
  {
    name: "Export PDF",
    invoke: () =>
      exportPdf(mockRequest("GET"), {
        params: Promise.resolve({ id: projectId }),
      }),
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("OPENAI_API_KEY", apiKey);
  vi.stubGlobal("fetch", vi.fn<typeof fetch>());
  vi.mocked(fetch).mockResolvedValue(
    Response.json({
      output: [
        {
          content: [
            { type: "output_text", text: JSON.stringify({ scenes }) },
          ],
        },
      ],
    }),
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe.each(endpointCases)("$name", ({ name, invoke }) => {
  it("requires an authenticated user", async () => {
    setupMocks({ user: null, isPro: true });

    const response = await invoke();

    expect(response.status).toBe(401);
    expect(mocks.isProUser).not.toHaveBeenCalled();
  });

  it("returns a server error when Supabase client configuration is broken", async () => {
    setupMocks({ user: null, isPro: true });
    mocks.createClient.mockRejectedValueOnce(
      new Error("Supabase belum dikonfigurasi."),
    );

    const response = await invoke();

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Layanan autentikasi server tidak tersedia.",
    });
    expect(mocks.isProUser).not.toHaveBeenCalled();
  });

  it("does not permit access to another user's project", async () => {
    const { filters } = setupMocks({
      user: { id: userId },
      isPro: true,
      project: null,
    });

    const response = await invoke();

    expect(response.status).toBe(404);
    expect(filters).toContainEqual(["user_id", userId]);
    expect(mocks.isProUser).not.toHaveBeenCalled();
  });

  it("returns 403 for a Free user without performing premium work", async () => {
    const { updates } = setupMocks({ user: { id: userId }, isPro: false });

    const response = await invoke();

    expect(response.status).toBe(403);
    expect(updates).toHaveLength(0);
    expect(fetch).not.toHaveBeenCalled();
    expect(mocks.createStoryboardPdf).not.toHaveBeenCalled();
  });

  it("allows an active Pro user", async () => {
    const { filters } = setupMocks({ user: { id: userId }, isPro: true });

    const response = await invoke();

    expect(response.status).toBe(200);
    expect(filters).toContainEqual(["user_id", userId]);

    if (name === "AI Storyboard") {
      expect(fetch).toHaveBeenCalledWith(
        "https://api.openai.com/v1/responses",
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: `Bearer ${apiKey}`,
          }),
        }),
      );
      expect(await response.text()).not.toContain(apiKey);
    }
  });
});
