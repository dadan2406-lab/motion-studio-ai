const productionUrl = "https://motion-studio-ai-sandy.vercel.app";
const syntheticProjectId = "00000000-0000-4000-8000-000000000001";
const projectIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const results = [];

function recordBlocked(name, expected, reason) {
  results.push({
    "Test name": name,
    "Expected status": expected,
    "Actual status": "NOT RUN",
    Result: "BLOCKED",
    Error: reason,
  });
}

async function runRequest({
  name,
  method,
  path,
  expected,
  acceptableStatuses = [expected],
  cookie,
  body,
}) {
  try {
    const response = await fetch(new URL(path, productionUrl), {
      method,
      headers: {
        ...(cookie ? { Cookie: cookie } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
    const actual = response.status;
    await response.body?.cancel();
    const passed = acceptableStatuses.includes(actual);
    results.push({
      "Test name": name,
      "Expected status": expected,
      "Actual status": actual,
      Result: passed ? "PASS" : "FAIL",
      Error: passed
        ? ""
        : `Expected HTTP ${expected}; received HTTP ${actual}. Response body was not logged.`,
    });
  } catch (error) {
    results.push({
      "Test name": name,
      "Expected status": expected,
      "Actual status": "ERROR",
      Result: "FAIL",
      Error: error instanceof Error ? error.message : "Request gagal.",
    });
  }
}

function getProjectId(name) {
  const value = process.env[name]?.trim();
  return value && projectIdPattern.test(value) ? value : undefined;
}

function getCookie(name) {
  const value = process.env[name]?.trim();
  return value || undefined;
}

function recordPdfResult({ name, cookieName, projectIdName, expected }) {
  const cookie = getCookie(cookieName);
  const projectId = getProjectId(projectIdName);

  if (!cookie || !projectId) {
    recordBlocked(
      name,
      String(expected),
      `Sediakan ${cookieName} dan UUID valid ${projectIdName} dari akun uji yang diizinkan.`,
    );
    return;
  }

  return runRequest({
    name,
    method: "GET",
    path: `/api/projects/${encodeURIComponent(projectId)}/export-pdf`,
    expected,
    cookie,
  });
}

async function main() {
  if (process.env.RUN_PRODUCTION_SECURITY_TESTS !== "1") {
    console.error(
      "Tidak ada request dikirim. Set RUN_PRODUCTION_SECURITY_TESTS=1 untuk mengonfirmasi pengujian production.",
    );
    process.exitCode = 2;
    return;
  }

  const noAuthCases = [
    {
      name: "Unauthenticated AI Storyboard",
      method: "POST",
      path: "/api/storyboard",
      body: {
        projectId: syntheticProjectId,
        title: "Security test",
        prompt: "Security test request",
      },
    },
    {
      name: "Unauthenticated Visual Prompt",
      method: "POST",
      path: `/api/projects/${syntheticProjectId}/visual-prompt`,
      body: { scene: 1 },
    },
    {
      name: "Unauthenticated PDF export",
      method: "GET",
      path: `/api/projects/${syntheticProjectId}/export-pdf`,
    },
  ];

  for (const testCase of noAuthCases) {
    await runRequest({ ...testCase, expected: 401 });
  }

  recordBlocked(
    "Free account denied AI Storyboard",
    "403",
    "POST dapat memanggil OpenAI berbayar jika guard gagal; gunakan mock atau staging.",
  );
  recordBlocked(
    "Free account denied Visual Prompt",
    "403",
    "POST dapat mengubah storyboard jika guard gagal; gunakan mock atau staging.",
  );
  recordBlocked(
    "Other user's project denied by AI Storyboard",
    "404 (403 acceptable)",
    "POST terautentikasi tidak dikirim ke production karena endpoint dapat memanggil OpenAI dan mengubah data.",
  );
  recordBlocked(
    "Other user's project denied by Visual Prompt",
    "404 (403 acceptable)",
    "POST terautentikasi tidak dikirim ke production karena endpoint dapat mengubah storyboard.",
  );
  recordBlocked(
    "Pro Active allowed to use AI Storyboard",
    "200",
    "POST akan memanggil OpenAI dan menyimpan storyboard; gunakan mock atau staging.",
  );
  recordBlocked(
    "Pro Active allowed to use Visual Prompt",
    "200",
    "POST akan menyimpan visual_prompt ke storyboard; gunakan mock atau staging.",
  );

  const freeProjectId = getProjectId("SECURITY_TEST_FREE_PROJECT_ID");
  const otherProjectId = getProjectId("SECURITY_TEST_OTHER_PROJECT_ID");
  const freeCookie = getCookie("SECURITY_TEST_FREE_COOKIE");

  if (
    freeProjectId &&
    otherProjectId &&
    freeProjectId === otherProjectId
  ) {
    recordBlocked(
      "Free account cannot export another user's PDF",
      "404 (403 acceptable)",
      "Project ID akun Free dan project akun lain harus berbeda.",
    );
  } else if (freeCookie && otherProjectId) {
    await runRequest({
      name: "Free account cannot export another user's PDF",
      method: "GET",
      path: `/api/projects/${encodeURIComponent(otherProjectId)}/export-pdf`,
      expected: "404 (403 acceptable)",
      acceptableStatuses: [403, 404],
      cookie: freeCookie,
    });
  } else {
    recordBlocked(
      "Free account cannot export another user's PDF",
      "404 (403 acceptable)",
      "Sediakan SECURITY_TEST_FREE_COOKIE dan UUID valid SECURITY_TEST_OTHER_PROJECT_ID.",
    );
  }

  await recordPdfResult({
    name: "Free account denied PDF export",
    cookieName: "SECURITY_TEST_FREE_COOKIE",
    projectIdName: "SECURITY_TEST_FREE_PROJECT_ID",
    expected: 403,
  });
  await recordPdfResult({
    name: "Pro Active allowed to export PDF",
    cookieName: "SECURITY_TEST_PRO_COOKIE",
    projectIdName: "SECURITY_TEST_PRO_PROJECT_ID",
    expected: 200,
  });

  console.table(results);
  const failures = results.filter((result) => result.Result === "FAIL").length;
  const blocked = results.filter(
    (result) => result.Result === "BLOCKED",
  ).length;
  console.log(
    `Production security tests: ${results.length - failures - blocked} PASS, ${failures} FAIL, ${blocked} BLOCKED.`,
  );

  if (failures > 0) {
    process.exitCode = 1;
  } else if (blocked > 0) {
    process.exitCode = 2;
  }
}

await main();
