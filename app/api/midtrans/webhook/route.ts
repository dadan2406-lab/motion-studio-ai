import { createHash, timingSafeEqual } from "node:crypto";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

type MidtransNotification = {
  order_id?: unknown;
  status_code?: unknown;
  gross_amount?: unknown;
  signature_key?: unknown;
  transaction_status?: unknown;
  fraud_status?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function getSupabaseProjectRef(url: string): string | null {
  try {
    const hostname = new URL(url).hostname;
    return hostname.endsWith(".supabase.co")
      ? hostname.slice(0, -".supabase.co".length)
      : null;
  } catch {
    return null;
  }
}

function isServiceRoleKeyForProject(url: string, key: string): boolean {
  const projectRef = getSupabaseProjectRef(url);
  const segments = key.split(".");

  if (!projectRef || segments.length !== 3) {
    return true;
  }

  try {
    const claims: unknown = JSON.parse(
      Buffer.from(segments[1], "base64url").toString("utf8"),
    );

    if (!isRecord(claims)) {
      return true;
    }

    return (
      (claims.role === undefined || claims.role === "service_role") &&
      (claims.ref === undefined || claims.ref === projectRef)
    );
  } catch {
    return true;
  }
}

function logDatabaseFailure(operation: string, error: unknown) {
  const code =
    isRecord(error) && typeof error.code === "string"
      ? error.code
      : "unknown";

  console.error(`Midtrans webhook ${operation} failed`, { code });
}

function hasValidSignature(
  notification: MidtransNotification,
  signatureSecretKey: string,
): notification is MidtransNotification & {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
  transaction_status: string;
} {
  const {
    order_id: orderId,
    status_code: statusCode,
    gross_amount: grossAmount,
    signature_key: signature,
    transaction_status: transactionStatus,
  } = notification;

  if (
    typeof orderId !== "string" ||
    typeof statusCode !== "string" ||
    typeof grossAmount !== "string" ||
    typeof signature !== "string" ||
    !/^[\da-f]{128}$/i.test(signature) ||
    typeof transactionStatus !== "string"
  ) {
    return false;
  }

  const expectedSignature = createHash("sha512")
    .update(`${orderId}${statusCode}${grossAmount}${signatureSecretKey}`)
    .digest();
  const receivedSignature = Buffer.from(signature, "hex");

  return (
    expectedSignature.length === receivedSignature.length &&
    timingSafeEqual(expectedSignature, receivedSignature)
  );
}

export async function POST(request: Request) {
  const signatureSecretKey = process.env.MIDTRANS_SIGNATURE_SECRET_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!signatureSecretKey || !supabaseUrl || !serviceRoleKey) {
    console.error("Midtrans webhook configuration is incomplete", {
      missingMidtransSignatureSecretKey: !signatureSecretKey,
      missingSupabaseUrl: !supabaseUrl,
      missingSupabaseServiceRoleKey: !serviceRoleKey,
    });
    return errorResponse("Konfigurasi webhook belum lengkap.", 500);
  }

  if (!isServiceRoleKeyForProject(supabaseUrl, serviceRoleKey)) {
    console.error("Midtrans webhook Supabase project configuration mismatch.");
    return errorResponse("Konfigurasi webhook belum lengkap.", 500);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    console.error("Midtrans webhook received invalid JSON.");
    return errorResponse("Notifikasi Midtrans tidak valid.", 400);
  }

  if (
    !isRecord(payload) ||
    !hasValidSignature(payload, signatureSecretKey)
  ) {
    console.error("Midtrans webhook signature validation failed.");
    return errorResponse("Signature notifikasi Midtrans tidak valid.", 401);
  }

  const notification = payload;
  let supabaseAdmin: ReturnType<typeof createSupabaseClient<Database>>;
  try {
    supabaseAdmin = createSupabaseClient<Database>(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      },
    );
  } catch (error) {
    logDatabaseFailure("admin client initialization", error);
    return errorResponse("Gagal menginisialisasi koneksi pembayaran.", 500);
  }

  let payment: { user_id: string; amount: number } | null;
  try {
    const { data, error } = await supabaseAdmin
      .from("payment_logs")
      .select("user_id, amount")
      .eq("order_id", notification.order_id)
      .maybeSingle();

    if (error) {
      logDatabaseFailure("payment lookup", error);
      return errorResponse("Gagal memverifikasi pembayaran.", 500);
    }
    payment = data;
  } catch (error) {
    logDatabaseFailure("payment lookup", error);
    return errorResponse("Gagal memverifikasi pembayaran.", 500);
  }

  if (!payment || Number(notification.gross_amount) !== payment.amount) {
    console.error(
      payment
        ? "Midtrans notification amount does not match payment record."
        : "Midtrans notification has no matching payment record.",
    );
    return errorResponse("Transaksi tidak ditemukan.", 404);
  }

  const transactionStatus = notification.transaction_status;
  const isPaid =
    notification.status_code === "200" &&
    (transactionStatus === "settlement" ||
      (transactionStatus === "capture" &&
        notification.fraud_status === "accept"));

  let paymentUpdateQuery = supabaseAdmin
    .from("payment_logs")
    .update({ status: transactionStatus })
    .eq("order_id", notification.order_id);

  paymentUpdateQuery = isPaid
    ? paymentUpdateQuery.neq("status", "settlement")
    : paymentUpdateQuery.not("status", "in", '("capture","settlement")');

  try {
    const { error } = await paymentUpdateQuery;
    if (error) {
      logDatabaseFailure("payment status update", error);
      return errorResponse("Gagal memperbarui status pembayaran.", 500);
    }
  } catch (error) {
    logDatabaseFailure("payment status update", error);
    return errorResponse("Gagal memperbarui status pembayaran.", 500);
  }

  if (isPaid) {
    try {
      const { error } = await supabaseAdmin
        .from("subscriptions")
        .upsert(
          {
            user_id: payment.user_id,
            plan: "pro",
            status: "active",
          },
          { onConflict: "user_id" },
        );

      if (error) {
        logDatabaseFailure("subscription upsert", error);
        return errorResponse("Gagal memperbarui langganan.", 500);
      }
    } catch (error) {
      logDatabaseFailure("subscription upsert", error);
      return errorResponse("Gagal memperbarui langganan.", 500);
    }
  }

  return Response.json({ received: true });
}
