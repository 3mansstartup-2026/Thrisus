import { Webhook } from "npm:standardwebhooks@1.0.0";

interface SendSmsHookPayload {
  user?: {
    phone?: string;
  };
  sms?: {
    otp?: string;
  };
}

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const rawHookSecret = Deno.env.get("SEND_SMS_HOOK_SECRET");
  if (!rawHookSecret) {
    console.error("Missing SEND_SMS_HOOK_SECRET environment variable");
    return jsonResponse({ error: "Hook secret not configured" }, 500);
  }

  const textbeeApiKey = Deno.env.get("TEXTBEE_API_KEY");
  if (!textbeeApiKey) {
    console.error("Missing TEXTBEE_API_KEY environment variable");
    return jsonResponse({ error: "SMS gateway key not configured" }, 500);
  }

  const rawBody = await req.text();
  const headers: Record<string, string> = {};
  for (const key of ["webhook-id", "webhook-timestamp", "webhook-signature"]) {
    const value = req.headers.get(key);
    if (value) {
      headers[key] = value;
    }
  }

  let payload: SendSmsHookPayload;
  try {
    const secret = rawHookSecret.replace(/^v1,whsec_/, "");
    const wh = new Webhook(secret);
    payload = wh.verify(rawBody, headers) as SendSmsHookPayload;
  } catch (err) {
    console.error("Webhook signature verification failed", {
      reason: err instanceof Error ? err.message : "invalid_signature",
    });
    return jsonResponse({ error: "Invalid webhook signature" }, 401);
  }

  const rawPhone = payload.user?.phone?.trim();
  const otp = payload.sms?.otp?.trim();
  if (!rawPhone || !otp) {
    return jsonResponse({ error: "Missing user.phone or sms.otp in payload" }, 400);
  }

  const phone = rawPhone.startsWith("+") ? rawPhone : `+${rawPhone}`;
  const deviceId = Deno.env.get("TEXTBEE_DEVICE_ID") || "6b1aa761fe7f17dbc8ca67d0";
  const rawSimSlot = Deno.env.get("TEXTBEE_SIM_SLOT")?.trim();
  const simSlotIndex =
    rawSimSlot !== undefined && rawSimSlot !== "" && /^\d+$/.test(rawSimSlot)
      ? Number.parseInt(rawSimSlot, 10)
      : 0;
  const message = `Hi from THRISHU’S ORNAMENTS! Your login key is ${otp}. Please enter it within 5 minutes.`;

  try {
    const gatewayRes = await fetch("https://api.textbee.dev/api/v1/gateway/send-sms", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": textbeeApiKey,
      },
      body: JSON.stringify({
        recipients: [phone],
        deviceId,
        simSlotIndex,
        message,
      }),
    });

    if (!gatewayRes.ok) {
      const safeDetail = (await gatewayRes.text().catch(() => ""))
        .replace(/[\r\n]+/g, " ")
        .slice(0, 120);
      console.error("TextBee SMS gateway returned non-2xx status", {
        status: gatewayRes.status,
        detail: safeDetail || "empty_body",
      });
      return jsonResponse({ error: "Failed to deliver SMS OTP" }, 502);
    }

    return jsonResponse({}, 200);
  } catch (err) {
    console.error("TextBee SMS gateway request failed", {
      reason: err instanceof Error ? err.message : "network_error",
    });
    return jsonResponse({ error: "SMS gateway request failed" }, 502);
  }
});
