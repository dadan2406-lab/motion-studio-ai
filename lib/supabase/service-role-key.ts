import "server-only";

type ValidationFailureReason =
  | "invalid_url"
  | "invalid_key_format"
  | "missing_role"
  | "invalid_role"
  | "missing_ref"
  | "project_mismatch"
  | "key_rejected"
  | "verification_failed"
  | "network_error";

export type ServiceRoleKeyValidation =
  | { valid: true; keyType: "legacy" | "secret"; projectRef: string }
  | { valid: false; reason: ValidationFailureReason };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSupabaseProjectUrl(value: string) {
  try {
    const url = new URL(value);
    const projectMatch = /^([a-z0-9-]+)\.supabase\.co$/.exec(url.hostname);

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.pathname !== "/" ||
      url.search ||
      url.hash ||
      !projectMatch
    ) {
      return null;
    }

    return { origin: url.origin, projectRef: projectMatch[1] };
  } catch {
    return null;
  }
}

function validateLegacyServiceRoleKey(
  key: string,
  projectRef: string,
): ServiceRoleKeyValidation {
  const segments = key.split(".");

  if (segments.length !== 3 || segments.some((segment) => segment.length === 0)) {
    return { valid: false, reason: "invalid_key_format" };
  }

  let claims: unknown;
  try {
    claims = JSON.parse(
      Buffer.from(segments[1], "base64url").toString("utf8"),
    );
  } catch {
    return { valid: false, reason: "invalid_key_format" };
  }

  if (!isRecord(claims)) {
    return { valid: false, reason: "invalid_key_format" };
  }
  if (typeof claims.role !== "string") {
    return { valid: false, reason: "missing_role" };
  }
  if (claims.role !== "service_role") {
    return { valid: false, reason: "invalid_role" };
  }
  if (typeof claims.ref !== "string") {
    return { valid: false, reason: "missing_ref" };
  }
  if (claims.ref !== projectRef) {
    return { valid: false, reason: "project_mismatch" };
  }

  return { valid: true, keyType: "legacy", projectRef };
}

async function verifySecretKeyForProject(
  origin: string,
  key: string,
  projectRef: string,
  fetcher: typeof fetch,
): Promise<ServiceRoleKeyValidation> {
  try {
    const response = await fetcher(`${origin}/rest/v1/`, {
      method: "GET",
      headers: {
        apikey: key,
        Accept: "application/openapi+json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });

    if (response.status === 401 || response.status === 403) {
      return { valid: false, reason: "key_rejected" };
    }
    if (!response.ok) {
      return { valid: false, reason: "verification_failed" };
    }

    return { valid: true, keyType: "secret", projectRef };
  } catch {
    return { valid: false, reason: "network_error" };
  }
}

export async function validateServiceRoleKeyForProject(
  url: string,
  key: string,
  fetcher: typeof fetch = fetch,
): Promise<ServiceRoleKeyValidation> {
  const project = parseSupabaseProjectUrl(url);
  if (!project) {
    return { valid: false, reason: "invalid_url" };
  }

  if (key.startsWith("sb_secret_")) {
    if (!/^sb_secret_[A-Za-z0-9_-]+$/.test(key)) {
      return { valid: false, reason: "invalid_key_format" };
    }

    return verifySecretKeyForProject(
      project.origin,
      key,
      project.projectRef,
      fetcher,
    );
  }

  return validateLegacyServiceRoleKey(key, project.projectRef);
}
