const STAGING_NOTIFICATION_ORIGIN =
  "https://motion-studio-ai-git-staging-dadan5.vercel.app";
const STAGING_NOTIFICATION_PATH = "/api/midtrans/webhook";
const STAGING_NOTIFICATION_URL =
  `${STAGING_NOTIFICATION_ORIGIN}${STAGING_NOTIFICATION_PATH}`;

export function validateMidtransNotificationUrl(
  value: string | undefined,
): string | null {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.origin !== STAGING_NOTIFICATION_ORIGIN ||
      url.pathname !== STAGING_NOTIFICATION_PATH ||
      url.search ||
      url.hash ||
      url.username ||
      url.password ||
      url.href !== STAGING_NOTIFICATION_URL
    ) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}
