import { createClient } from "@/lib/supabase/server";
import { validateMidtransNotificationUrl } from "@/lib/midtrans-notification-url";

const TRANSACTION_AMOUNT = 99000;
const MIDTRANS_SNAP_URL =
  "https://app.sandbox.midtrans.com/snap/v1/transactions";

function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function redactMidtransError(message: string, serverKey: string): string {
  const encodedCredentials = Buffer.from(`${serverKey}:`).toString("base64");
  return message
    .split(serverKey)
    .join("[REDACTED]")
    .split(encodedCredentials)
    .join("[REDACTED]");
}

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    return errorResponse(
      `Gagal memverifikasi sesi pengguna: ${userError.message}`,
      500,
    );
  }

  if (!user) {
    return errorResponse("Silakan login untuk membuat transaksi.", 401);
  }

  const email = user.email?.trim();
  if (!email) {
    return errorResponse("Email pengguna tidak tersedia.", 400);
  }

  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey) {
    return errorResponse(
      "MIDTRANS_SERVER_KEY belum dikonfigurasi di environment server.",
      500,
    );
  }

  const notificationUrl = validateMidtransNotificationUrl(
    process.env.MIDTRANS_NOTIFICATION_URL,
  );
  if (!notificationUrl) {
    return errorResponse(
      "MIDTRANS_NOTIFICATION_URL harus diatur ke URL webhook Staging yang valid.",
      500,
    );
  }

  let timestamp = Date.now();
  let orderId = "";
  let paymentLogSaved = false;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    orderId = `PRO-${timestamp}`;
    timestamp += 1;

    const { error: paymentLogError } = await supabase
      .from("payment_logs")
      .insert({
        user_id: user.id,
        order_id: orderId,
        amount: TRANSACTION_AMOUNT,
        status: "pending",
      });

    if (!paymentLogError) {
      paymentLogSaved = true;
      break;
    }

    if (paymentLogError.code !== "23505") {
      return errorResponse(
        `Gagal menyimpan log pembayaran: ${paymentLogError.message}`,
        500,
      );
    }
  }

  if (!paymentLogSaved) {
    return errorResponse(
      "Gagal membuat order_id unik. Silakan coba lagi.",
      500,
    );
  }

  let midtransResponse: Response;
  try {
    midtransResponse = await fetch(MIDTRANS_SNAP_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Override-Notification": notificationUrl,
      },
      body: JSON.stringify({
        transaction_details: {
          order_id: orderId,
          gross_amount: TRANSACTION_AMOUNT,
        },
        customer_details: { email },
      }),
      cache: "no-store",
    });
  } catch {
    return errorResponse("Tidak dapat menghubungi Midtrans Sandbox.", 502);
  }

  if (!midtransResponse.ok) {
    const errorBody = await midtransResponse.text();
    console.error("Midtrans transaction failed", {
      status: midtransResponse.status,
      message: redactMidtransError(errorBody, serverKey),
    });
    return errorResponse(
      "Pembayaran belum dapat diproses oleh Midtrans. Silakan coba lagi nanti.",
      midtransResponse.status,
    );
  }

  let midtransResult: unknown;
  try {
    midtransResult = await midtransResponse.json();
  } catch {
    return errorResponse(
      "Midtrans mengembalikan response yang tidak dapat dibaca.",
      502,
    );
  }

  if (!isRecord(midtransResult) || typeof midtransResult.token !== "string") {
    return errorResponse("Midtrans tidak mengembalikan Snap token.", 502);
  }

  return Response.json({
    snapToken: midtransResult.token,
    orderId,
  });
}
