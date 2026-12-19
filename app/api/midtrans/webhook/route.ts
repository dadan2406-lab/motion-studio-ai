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
    console.error("Midtrans webhook server configuration is incomplete.");
    return errorResponse("Konfigurasi webhook belum lengkap.", 500);
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return errorResponse("Notifikasi Midtrans tidak valid.", 400);
  }

  if (
    !isRecord(payload) ||
    !hasValidSignature(payload, signatureSecretKey)
  ) {
    return errorResponse("Signature notifikasi Midtrans tidak valid.", 401);
  }

  const notification = payload;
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

  const { data: payment, error: paymentLookupError } = await supabaseAdmin
    .from("payment_logs")
    .select("user_id, amount")
    .eq("order_id", notification.order_id)
    .maybeSingle();

  if (paymentLookupError) {
    console.error("Could not look up Midtrans payment", {
      error: paymentLookupError.message,
    });
    return errorResponse("Gagal memverifikasi pembayaran.", 500);
  }

  if (!payment || Number(notification.gross_amount) !== payment.amount) {
    console.error("Midtrans notification does not match a payment record", {
      orderId: notification.order_id,
    });
    return errorResponse("Transaksi tidak ditemukan.", 404);
  }

  const transactionStatus = notification.transaction_status;
  const isPaid =
    notification.status_code === "200" &&
    notification.fraud_status === "accept" &&
    (transactionStatus === "settlement" || transactionStatus === "capture");

  let paymentUpdateQuery = supabaseAdmin
    .from("payment_logs")
    .update({ status: transactionStatus })
    .eq("order_id", notification.order_id);

  paymentUpdateQuery = isPaid
    ? paymentUpdateQuery.neq("status", "settlement")
    : paymentUpdateQuery.not("status", "in", '("capture","settlement")');

  const { error: paymentUpdateError } = await paymentUpdateQuery;

  if (paymentUpdateError) {
    console.error("Could not update Midtrans payment status", {
      orderId: notification.order_id,
      error: paymentUpdateError.message,
    });
    return errorResponse("Gagal memperbarui status pembayaran.", 500);
  }

  if (isPaid) {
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
      console.error("Could not activate verified Midtrans subscription", {
        orderId: notification.order_id,
        error: subscriptionError.message,
      });
      return errorResponse("Gagal memperbarui langganan.", 500);
    }
  }

  return Response.json({ received: true });
}
