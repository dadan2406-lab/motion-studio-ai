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

function errorResponse(message: string, status: number, stage: string) {
  console.error("Midtrans webhook failed", {
    stage,
    httpStatus: status,
  });
  return Response.json({ error: message }, { status });
}

function logWebhookStage(stage: string) {
  console.info("Midtrans webhook stage", { stage });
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

function logDatabaseFailure(stage: string, error: unknown) {
  const code =
    isRecord(error) && typeof error.code === "string"
      ? error.code
      : "unknown";

  console.error("Midtrans webhook database operation failed", {
    stage,
    code,
  });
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
  let stage = "configuration";
  logWebhookStage("request_received");

  try {
    const signatureSecretKey = process.env.MIDTRANS_SIGNATURE_SECRET_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!signatureSecretKey || !supabaseUrl || !serviceRoleKey) {
      return errorResponse(
        "Konfigurasi webhook belum lengkap.",
        500,
        "configuration",
      );
    }
    logWebhookStage("configuration_validated");

    stage = "supabase_project_validation";
    if (!isServiceRoleKeyForProject(supabaseUrl, serviceRoleKey)) {
      return errorResponse(
        "Konfigurasi webhook belum lengkap.",
        500,
        stage,
      );
    }
    logWebhookStage("supabase_project_validated");

    stage = "notification_parsing";
    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return errorResponse(
        "Notifikasi Midtrans tidak valid.",
        400,
        stage,
      );
    }
    logWebhookStage("notification_parsed");

    stage = "signature_validation";
    if (
      !isRecord(payload) ||
      !hasValidSignature(payload, signatureSecretKey)
    ) {
      return errorResponse(
        "Signature notifikasi Midtrans tidak valid.",
        401,
        stage,
      );
    }
    const notification = payload;
    logWebhookStage("signature_verified");

    stage = "supabase_client_initialization";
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
      logDatabaseFailure(stage, error);
      return errorResponse(
        "Gagal menginisialisasi koneksi pembayaran.",
        500,
        stage,
      );
    }
    logWebhookStage("supabase_client_initialized");

    stage = "payment_lookup";
    let payment: { user_id: string; amount: number } | null;
    try {
      const { data, error } = await supabaseAdmin
        .from("payment_logs")
        .select("user_id, amount")
        .eq("order_id", notification.order_id)
        .maybeSingle();

      if (error) {
        logDatabaseFailure(stage, error);
        return errorResponse(
          "Gagal memverifikasi pembayaran.",
          500,
          stage,
        );
      }
      payment = data;
    } catch (error) {
      logDatabaseFailure(stage, error);
      return errorResponse(
        "Gagal memverifikasi pembayaran.",
        500,
        stage,
      );
    }
    logWebhookStage("payment_lookup_completed");

    stage = "payment_validation";
    if (!payment) {
      return errorResponse(
        "Transaksi tidak ditemukan.",
        404,
        "payment_record_not_found",
      );
    }
    if (Number(notification.gross_amount) !== payment.amount) {
      return errorResponse(
        "Transaksi tidak ditemukan.",
        404,
        "payment_amount_mismatch",
      );
    }
    logWebhookStage("payment_validated");

    const transactionStatus = notification.transaction_status;
    const isPaid =
      notification.status_code === "200" &&
      (transactionStatus === "settlement" ||
        (transactionStatus === "capture" &&
          notification.fraud_status === "accept"));

    stage = "payment_status_update";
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
        logDatabaseFailure(stage, error);
        return errorResponse(
          "Gagal memperbarui status pembayaran.",
          500,
          stage,
        );
      }
    } catch (error) {
      logDatabaseFailure(stage, error);
      return errorResponse(
        "Gagal memperbarui status pembayaran.",
        500,
        stage,
      );
    }
    logWebhookStage("payment_status_updated");

    if (isPaid) {
      stage = "subscription_upsert";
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
          logDatabaseFailure(stage, error);
          return errorResponse(
            "Gagal memperbarui langganan.",
            500,
            stage,
          );
        }
      } catch (error) {
        logDatabaseFailure(stage, error);
        return errorResponse(
          "Gagal memperbarui langganan.",
          500,
          stage,
        );
      }
      logWebhookStage("subscription_updated");
    }

    console.info("Midtrans webhook completed", {
      stage: "complete",
      httpStatus: 200,
    });
    return Response.json({ received: true });
  } catch {
    return errorResponse(
      "Terjadi kesalahan saat memproses notifikasi pembayaran.",
      500,
      stage,
    );
  }
}
