/**
 * WhatsApp order confirmation through the WhatsApp Cloud API (same account as the Zim bot).
 *
 * Business-initiated messages must use a Meta-approved template. Nothing is sent until a real,
 * approved template is configured: with no WHATSAPP_ORDER_TEMPLATE the confirmation is SKIPPED
 * and logged. Meta's test template `hello_world` is never sent to customers unless
 * WHATSAPP_ALLOW_TEST_TEMPLATE=true (for trying the test number only).
 *
 * Settings (no code change needed to switch templates):
 *   WHATSAPP_ORDER_TEMPLATE   approved template name, e.g. fubach_order_confirmation
 *   WHATSAPP_TEMPLATE_LANG    its language code exactly as approved in Meta, default "en"
 *   WHATSAPP_TEMPLATE_PARAMS  body variables in order {{1}},{{2}},..., comma-separated, from:
 *                             name, invoice, amount, ref, fulfilment
 *                             default "name,invoice,amount,fulfilment"; "none" = no variables
 * The proposed template is in docs/whatsapp-order-template.md.
 */

export const TEMPLATE_PARAM_KEYS = ["name", "invoice", "amount", "ref", "fulfilment"] as const;
export type TemplateParamKey = (typeof TEMPLATE_PARAM_KEYS)[number];
export const DEFAULT_TEMPLATE_PARAMS: TemplateParamKey[] = ["name", "invoice", "amount", "fulfilment"];
const TEST_TEMPLATE = "hello_world";

export interface WhatsAppConfig {
  token: string;
  phoneNumberId: string;
  version: string;
  /** Empty = no approved template yet: nothing is sent. */
  template: string;
  language: string;
  params: string[];
  allowTestTemplate?: boolean;
}

export interface OrderInfo {
  name: string;
  invoiceNumber: string;
  amountText: string;
  ref: string;
  fulfilmentText?: string;
}

export type HttpPost = (url: string, body: unknown, headers: Record<string, string>) => Promise<{ status: number; json: any }>;

export interface WhatsAppResult {
  sent: boolean;
  /** True when sending was deliberately not attempted (not an error). */
  skipped?: boolean;
  id?: string;
  to?: string;
  problem?: string;
}

function parseParams(raw: string | undefined): string[] {
  if (raw === undefined) return [...DEFAULT_TEMPLATE_PARAMS];
  if (!raw.trim() || raw.trim().toLowerCase() === "none") return [];
  return raw.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
}

export function whatsAppConfigFromEnv(env: Record<string, string | undefined>): WhatsAppConfig {
  return {
    token: env.WHATSAPP_TOKEN || "",
    phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID || "",
    version: env.WHATSAPP_GRAPH_VERSION || "v26.0",
    template: (env.WHATSAPP_ORDER_TEMPLATE || "").trim(),
    language: (env.WHATSAPP_TEMPLATE_LANG || "en").trim(),
    params: parseParams(env.WHATSAPP_TEMPLATE_PARAMS),
    allowTestTemplate: env.WHATSAPP_ALLOW_TEST_TEMPLATE === "true",
  };
}

/** Why this config must not send, or null when it may. */
export function templateProblem(cfg: WhatsAppConfig): string | null {
  if (!cfg.template) return "No approved WhatsApp order template is set (WHATSAPP_ORDER_TEMPLATE), so the confirmation was not sent";
  if (cfg.template === TEST_TEMPLATE && !cfg.allowTestTemplate) {
    return "WHATSAPP_ORDER_TEMPLATE is Meta's test template hello_world, which is not sent to customers. Set the approved order template";
  }
  const unknown = cfg.params.filter((k) => !(TEMPLATE_PARAM_KEYS as readonly string[]).includes(k));
  if (unknown.length) return `Unknown WHATSAPP_TEMPLATE_PARAMS value(s): ${unknown.join(", ")}. Use: ${TEMPLATE_PARAM_KEYS.join(", ")}`;
  return null;
}

/**
 * Digits-only international number for WhatsApp, or null if it cannot be known.
 * The shop is in Nigeria, so an 11-digit local number starting with 0 is treated as +234.
 * Any other local number (e.g. a foreign number such as a UK 07x number) must be typed with its country code.
 */
export function toWhatsAppNumber(raw?: string): string | null {
  if (!raw) return null;
  let s = String(raw).trim().replace(/[\s().-]/g, "");
  if (s.startsWith("+")) s = s.slice(1);
  else if (s.startsWith("00")) s = s.slice(2);
  else if (/^0\d{10}$/.test(s)) s = `234${s.slice(1)}`;
  else if (s.startsWith("0")) return null;
  return /^\d{10,15}$/.test(s) ? s : null;
}

/** Meta rejects parameters with new lines, tabs or more than 4 spaces in a row. */
const templateText = (v: string | undefined) => String(v ?? "").replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim() || "-";

export function buildTemplateMessage(cfg: WhatsAppConfig, to: string, info: OrderInfo) {
  const template: Record<string, unknown> = { name: cfg.template, language: { code: cfg.language } };
  const values: Record<TemplateParamKey, string | undefined> = {
    name: info.name, invoice: info.invoiceNumber, amount: info.amountText, ref: info.ref, fulfilment: info.fulfilmentText,
  };
  if (cfg.template !== TEST_TEMPLATE && cfg.params.length) {
    template.components = [{
      type: "body",
      parameters: cfg.params.map((k) => ({ type: "text", text: templateText(values[k as TemplateParamKey]) })),
    }];
  }
  return { messaging_product: "whatsapp", to, type: "template", template };
}

const KNOWN_ERRORS: Record<number, string> = {
  131030: "Recipient is not on the test allowed list: add the number under Meta > WhatsApp > API Setup (test recipients)",
  190: "WhatsApp access token expired or invalid: generate a new one in Meta and update WHATSAPP_TOKEN",
  132001: "Template not found or not approved for this language",
};

export async function sendOrderWhatsApp(post: HttpPost, cfg: WhatsAppConfig, rawNumber: string | undefined, info: OrderInfo): Promise<WhatsAppResult> {
  const skip = templateProblem(cfg);
  if (skip) return { sent: false, skipped: true, problem: skip };
  if (!cfg.token || !cfg.phoneNumberId) return { sent: false, problem: "WhatsApp is not configured (WHATSAPP_TOKEN / WHATSAPP_PHONE_NUMBER_ID)" };
  const to = toWhatsAppNumber(rawNumber);
  if (!to) return { sent: false, problem: "WhatsApp number must include the country code (e.g. +234... or +44...)" };

  try {
    const res = await post(
      `https://graph.facebook.com/${cfg.version}/${cfg.phoneNumberId}/messages`,
      buildTemplateMessage(cfg, to, info),
      { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    );
    const id = res.json?.messages?.[0]?.id;
    if (res.status < 300 && id) return { sent: true, id, to };
    const err = res.json?.error;
    return { sent: false, to, problem: KNOWN_ERRORS[err?.code] || `WhatsApp API ${res.status}: ${err?.message || "no message id returned"}` };
  } catch (e: any) {
    return { sent: false, to, problem: `WhatsApp request failed: ${e?.message || e}` };
  }
}
