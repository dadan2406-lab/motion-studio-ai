import { describe, expect, it } from "vitest";
import { validateMidtransNotificationUrl } from "../lib/midtrans-notification-url";

const stagingNotificationUrl =
  "https://motion-studio-ai-git-staging-dadan5.vercel.app/api/midtrans/webhook";

describe("validateMidtransNotificationUrl", () => {
  it("accepts the Staging webhook URL", () => {
    expect(validateMidtransNotificationUrl(stagingNotificationUrl)).toBe(
      stagingNotificationUrl,
    );
  });

  it("rejects the Production webhook URL", () => {
    expect(
      validateMidtransNotificationUrl(
        "https://motion-studio-ai-sandy.vercel.app/api/midtrans/webhook",
      ),
    ).toBeNull();
  });

  it("rejects the old Preview deployment URL", () => {
    expect(
      validateMidtransNotificationUrl(
        "https://motion-studio-gnvufy1y2-dadan5.vercel.app/api/midtrans/webhook",
      ),
    ).toBeNull();
  });

  it("rejects an HTTP URL", () => {
    expect(
      validateMidtransNotificationUrl(
        "http://motion-studio-ai-git-staging-dadan5.vercel.app/api/midtrans/webhook",
      ),
    ).toBeNull();
  });

  it("rejects a malformed URL", () => {
    expect(validateMidtransNotificationUrl("not a URL")).toBeNull();
  });

  it("rejects an empty URL", () => {
    expect(validateMidtransNotificationUrl("")).toBeNull();
  });

  it("rejects an unset URL", () => {
    expect(validateMidtransNotificationUrl(undefined)).toBeNull();
  });
});
