import type { User } from "@supabase/supabase-js";

type AdminUser = Pick<User, "email" | "email_confirmed_at">;

export function getMidtransSyncAdminEmails(): string[] {
  return (process.env.MIDTRANS_SYNC_ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function isMidtransSyncAdmin(
  user: AdminUser | null,
  adminEmails = getMidtransSyncAdminEmails(),
): boolean {
  return Boolean(
    user?.email &&
      user.email_confirmed_at &&
      adminEmails.includes(user.email.trim().toLowerCase()),
  );
}
