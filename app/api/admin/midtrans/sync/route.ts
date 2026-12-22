import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import {
  getMidtransSyncAdminEmails,
  isMidtransSyncAdmin,
} from "@/lib/midtrans-sync-admin";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

const MIDTRANS_STATUS_URL = "https://api.sandbox.midtrans.com/v2";

type MidtransTransactionStatus = {
  order_id?: unknown;
  gross_amount?: unknown;
  status_code?: unknown;
  transaction_status?: unknown;
  fraud_status?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function errorResponse(
  message: string,
  status: number,
  stage: string,
  outcome?: "pending",
) {
  console.error("Midtrans payment sync failed", {
    stage,
    httpStatus: status,
  });
  return Response.json(
    { error: message, ...(outcome ? { outcome } : {}) },
    { status },
  );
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

  console.error("Midtrans payment sync database failure", {
    stage,
    code,
  });
}

function isMatchingGrossAmount(value: unknown, expectedAmount: number) {
  return (
    typeof value === "string" &&
    /^\d+(?:\.\d{1,2})?$/.test(value) &&
    Number(value) === expectedAmount
  );
}

export async function POST(request: Request) {
  let stage = "admin_authentication";

  try {
    const sessionClient = await createClient();
    const {
      data: { user },
      error: authError,
    } = await sessionClient.auth.getUser();

    if (authError || !user) {
      return errorResponse("Silakan login untuk melanjutkan.", 401, stage);
    }

    stage = "admin_authorization";
    const adminEmails = getMidtransSyncAdminEmails();

    if (adminEmails.length === 0) {
      return errorResponse(
        "Sinkronisasi pembayaran belum dikonfigurasi.",
        503,
        "admin_configuration",
      );
    }

    if (!isMidtransSyncAdmin(user, adminEmails)) {
      return errorResponse("Akses administrator diperlukan.", 403, stage);
    }

    stage = "request_validation";
    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return errorResponse("Permintaan tidak valid.", 400, stage);
    }

    if (
      !isRecord(payload) ||
      Object.keys(payload).length !== 1 ||
      typeof payload.order_id !== "string" ||
      !/^[\w.-]{1,128}$/.test(payload.order_id)
    ) {
      return errorResponse(
        "Permintaan harus berisi order_id yang valid.",
        400,
        stage,
      );
    }
    const requestedOrderId = payload.order_id;

    stage = "configuration";
    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!serverKey || !supabaseUrl || !serviceRoleKey) {
      return errorResponse(
        "Konfigurasi sinkronisasi pembayaran belum lengkap.",
        500,
        stage,
      );
    }

    if (!isServiceRoleKeyForProject(supabaseUrl, serviceRoleKey)) {
      return errorResponse(
        "Konfigurasi sinkronisasi pembayaran tidak valid.",
        500,
        "supabase_project_validation",
      );
    }

    stage = "supabase_client_initialization";
    const supabaseAdmin = createSupabaseClient<Database>(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      },
    );

    stage = "payment_lookup";
    const { data: payment, error: paymentError } = await supabaseAdmin
      .from("payment_logs")
      .select("order_id, user_id, amount")
      .eq("order_id", requestedOrderId)
      .maybeSingle();

    if (paymentError) {
      logDatabaseFailure(stage, paymentError);
      return errorResponse(
        "Gagal memverifikasi catatan pembayaran.",
        500,
        stage,
      );
    }

    if (!payment || payment.order_id !== requestedOrderId) {
      return errorResponse("Transaksi tidak ditemukan.", 404, stage);
    }

    stage = "midtrans_status_request";
    let midtransResponse: Response;
    try {
      midtransResponse = await fetch(
        `${MIDTRANS_STATUS_URL}/${encodeURIComponent(payment.order_id)}/status`,
        {
          headers: {
            Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`,
            Accept: "application/json",
          },
          cache: "no-store",
        },
      );
    } catch {
      return errorResponse(
        "Tidak dapat menghubungi Midtrans Sandbox.",
        502,
        stage,
      );
    }

    if (!midtransResponse.ok) {
      console.error("Midtrans status API returned an unsuccessful response", {
        stage,
        httpStatus: 502,
        midtransHttpStatus: midtransResponse.status,
      });
      return errorResponse(
        "Midtrans belum dapat memverifikasi transaksi.",
        502,
        stage,
      );
    }

    stage = "midtrans_response_validation";
    let midtransPayload: unknown;
    try {
      midtransPayload = await midtransResponse.json();
    } catch {
      return errorResponse(
        "Respons status Midtrans tidak valid.",
        502,
        stage,
      );
    }

    if (!isRecord(midtransPayload)) {
      return errorResponse(
        "Respons status Midtrans tidak valid.",
        502,
        stage,
      );
    }
    const transaction = midtransPayload as MidtransTransactionStatus;

    if (transaction.order_id !== payment.order_id) {
      return errorResponse(
        "Order ID dari Midtrans tidak cocok.",
        409,
        "order_id_validation",
      );
    }

    if (!isMatchingGrossAmount(transaction.gross_amount, payment.amount)) {
      return errorResponse(
        "Nominal transaksi tidak cocok.",
        409,
        "gross_amount_validation",
      );
    }

    if (
      transaction.status_code !== "200" &&
      transaction.status_code !== 200
    ) {
      return errorResponse(
        "Midtrans belum mengonfirmasi pembayaran.",
        409,
        "status_code_validation",
        transaction.transaction_status === "pending" ? "pending" : undefined,
      );
    }

    if (
      transaction.transaction_status !== "settlement" &&
      transaction.transaction_status !== "capture"
    ) {
      return errorResponse(
        "Status transaksi belum menunjukkan pembayaran berhasil.",
        409,
        "transaction_status_validation",
        transaction.transaction_status === "pending" ? "pending" : undefined,
      );
    }

    if (
      transaction.transaction_status === "capture" &&
      transaction.fraud_status !== "accept"
    ) {
      return errorResponse(
        "Status fraud transaksi belum diterima Midtrans.",
        409,
        "fraud_status_validation",
      );
    }

    const confirmedStatus = transaction.transaction_status;
    stage = "payment_status_update";
    let paymentUpdateQuery = supabaseAdmin
      .from("payment_logs")
      .update({ status: confirmedStatus })
      .eq("order_id", payment.order_id);

    paymentUpdateQuery =
      confirmedStatus === "settlement"
        ? paymentUpdateQuery.neq("status", "settlement")
        : paymentUpdateQuery.not("status", "in", '("capture","settlement")');

    const { error: updateError } = await paymentUpdateQuery;
    if (updateError) {
      logDatabaseFailure(stage, updateError);
      return errorResponse(
        "Gagal memperbarui status pembayaran.",
        500,
        stage,
      );
    }

    stage = "subscription_upsert";
    const { error: subscriptionError } = await supabaseAdmin
      .from("subscriptions")
      .upsert(
        {
          user_id: payment.user_id,
          plan: "pro",
          status: "active",
        },
        { onConflict: "user_id" },
      );

    if (subscriptionError) {
      logDatabaseFailure(stage, subscriptionError);
      return errorResponse(
        "Gagal mengaktifkan langganan.",
        500,
        stage,
      );
    }

    console.info("Midtrans payment sync completed", {
      stage: "complete",
      httpStatus: 200,
    });
    return Response.json({ synced: true, status: confirmedStatus });
  } catch {
    return errorResponse(
      "Terjadi kesalahan saat menyinkronkan pembayaran.",
      500,
      stage,
    );
  }
}
