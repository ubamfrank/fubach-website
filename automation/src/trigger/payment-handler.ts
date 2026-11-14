import { task, logger, AbortTaskRunError } from "@trigger.dev/sdk";
import { recordOrderInZoho, invoiceEmailCcFromEnv, OrderNeedsReview, type PaymentPayload, type ZohoCall } from "../zoho-order";
import { sendOrderWhatsApp, whatsAppConfigFromEnv, type HttpPost } from "../whatsapp";

const postJson: HttpPost = async (url, body, headers) => {
  const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
  return { status: res.status, json: await res.json().catch(() => ({})) };
};

export type { PaymentPayload };

// ── Zoho Books connection ─────────────────────────────────────────────────────

const ZOHO_AUTH_URL = "https://accounts.zoho.com/oauth/v2/token";
const ZOHO_API_BASE = "https://www.zohoapis.com/books/v3";

async function getAccessToken(): Promise<string> {
  const res = await fetch(ZOHO_AUTH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    // Secrets in the body, never in the URL (URLs end up in logs)
    body: new URLSearchParams({
      refresh_token: process.env.ZOHO_REFRESH_TOKEN || "",
      client_id: process.env.ZOHO_CLIENT_ID || "",
      client_secret: process.env.ZOHO_CLIENT_SECRET || "",
      grant_type: "refresh_token",
    }),
  });
  const data: any = await res.json();
  if (!data.access_token) throw new Error(`Zoho auth failed: ${data.error_description || data.error || res.status}`);
  return data.access_token;
}

function zohoCall(token: string): ZohoCall {
  const orgId = process.env.ZOHO_ORG_ID;
  if (!orgId) throw new Error("ZOHO_ORG_ID is not set");
  return async (method, path, body) => {
    const sep = path.includes("?") ? "&" : "?";
    const res = await fetch(`${ZOHO_API_BASE}${path}${sep}organization_id=${orgId}`, {
      method,
      headers: { Authorization: `Zoho-oauthtoken ${token}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status >= 500) throw new Error(`Zoho ${method} ${path.split("?")[0]} returned ${res.status}`);
    try {
      return await res.json();
    } catch {
      throw new Error(`Zoho ${method} ${path.split("?")[0]} returned ${res.status} with a non-JSON body`);
    }
  };
}

// ── Task ──────────────────────────────────────────────────────────────────────

/**
 * Triggered after a Paystack payment is verified (browser /verify or Paystack webhook).
 * Customer -> confirmed Sales Order -> sent Invoice -> Payment. Safe to retry: every step
 * reuses what an earlier attempt created (see src/zoho-order.ts and its tests).
 */
export const processPaymentTask = task({
  id: "process-payment",
  retry: {
    maxAttempts: 3,
    minTimeoutInMs: 5000,
    maxTimeoutInMs: 30000,
    factor: 2,
  },
  run: async (payload: PaymentPayload) => {
    logger.info("Recording paid order in Zoho", { paystackRef: payload.paystackRef, amount: payload.amount, fulfilment: payload.customer?.fulfilment });
    const token = await getAccessToken();
    const wa = whatsAppConfigFromEnv(process.env);
    let result;
    try {
      result = await recordOrderInZoho(zohoCall(token), payload, {
        whatsapp: (rawNumber, info) => sendOrderWhatsApp(postJson, wa, rawNumber, info),
      }, { invoiceEmailCc: invoiceEmailCcFromEnv(process.env) });
    } catch (e) {
      // Retrying cannot fix these; stop now so the failed run is visible at once
      if (e instanceof OrderNeedsReview) throw new AbortTaskRunError(e.message);
      throw e;
    }
    logger.info("Order recorded in Zoho Books", { ...result });
    if (!result.invoiceEmailed) {
      logger.warn("Order recorded, but the invoice email was NOT sent: send it from Zoho by hand", { paystackRef: payload.paystackRef, problem: result.emailProblem });
    }
    if (result.whatsapp === "skipped" && result.whatsappProblem) {
      logger.warn("WhatsApp confirmation skipped (not sent)", { paystackRef: payload.paystackRef, reason: result.whatsappProblem });
    }
    if (result.whatsapp === "failed") {
      logger.warn("Order recorded, but the WhatsApp confirmation was NOT sent", { paystackRef: payload.paystackRef, problem: result.whatsappProblem });
    }
    return result;
  },
});
