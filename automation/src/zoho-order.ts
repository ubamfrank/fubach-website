/**
 * Record a paid web order in Zoho Books:
 *   customer (found by exact email, or created) -> sales order (confirmed) -> invoice (sent) -> payment
 *
 * Every step looks for what an earlier attempt already created (by Paystack reference), so a
 * retry after a partial failure never duplicates anything. No sales receipt: invoice + payment
 * already records the sale, and a receipt as well would count the sale and the stock twice.
 *
 * Zoho behaviour this relies on (tested against the live org on 12 Oct 2026):
 *  - GET /contacts IGNORES `email=` and `email_contains=` (returns every contact); `email_startswith`
 *    filters, and we still confirm the exact email ourselves.
 *  - A contact's email is stored on contact_persons, not a top-level field.
 *  - The org has no sales-order custom fields; the Paystack ref goes in `reference_number`.
 *  - Invoices come from CONFIRMED sales orders: POST /invoices/fromsalesorder?salesorder_id=...
 */

export type ZohoCall = (method: "GET" | "POST", path: string, body?: unknown) => Promise<any>;

export interface CartItem {
  item_id: string;
  name: string;
  price: number;
  quantity: number;
  description?: string;
}

export interface Customer {
  name: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  fulfilment?: "pickup" | "delivery";
  whatsapp?: string;
}

export interface PaymentPayload {
  customer: Customer;
  cartItems: CartItem[];
  paystackRef: string;
  amount: number;
  paidAt: string;
  /** Free delivery within Ajah (store rule, worked out from the signed order). Missing = not free. */
  freeDelivery?: boolean;
}

export interface RecordedOrder {
  customerId: string;
  salesOrderId: string;
  invoiceId: string;
  paymentId: string;
  paystackRef: string;
  invoiceEmailed: boolean;
  emailProblem?: string;
  whatsapp: "sent" | "skipped" | "failed";
  whatsappProblem?: string;
}

/** Optional customer notifications, injected by the task (kept out of this module for testing). */
export interface Notifiers {
  whatsapp?: (rawNumber: string, info: { name: string; invoiceNumber: string; amountText: string; ref: string; fulfilmentText: string }) =>
    Promise<{ sent: boolean; skipped?: boolean; id?: string; to?: string; problem?: string }>;
}

/** Settings from the environment, injected by the task (kept out of this module for testing). */
export interface OrderSettings {
  /** Who gets a copy of the paid-invoice email. Undefined = DEFAULT_INVOICE_EMAIL_CC. */
  invoiceEmailCc?: string[];
}

/** Owner decision 11 Nov 2026: copy Francis (owner@example.com) only on every paid-invoice email. */
export const DEFAULT_INVOICE_EMAIL_CC = ["owner@example.com"];

/**
 * INVOICE_EMAIL_CC: comma-separated addresses. Not set = the defaults above.
 * Set to "none" (or empty) to send to the customer only. Invalid addresses are dropped.
 */
export function invoiceEmailCcFromEnv(env: Record<string, string | undefined>): string[] {
  const raw = env.INVOICE_EMAIL_CC;
  if (raw === undefined) return [...DEFAULT_INVOICE_EMAIL_CC];
  if (!raw.trim() || raw.trim().toLowerCase() === "none") return [];
  return raw.split(",").map((x) => x.trim()).filter((x) => /^[^\s@,;]+@[^\s@,;]+\.[A-Za-z]{2,}$/.test(x));
}

const WHATSAPP_MARKER = "WhatsApp order confirmation sent";

// Same facts as fubach-store/src/lib/site.js
const SHOP = {
  address: "1 Sample Street, Ajah, Lagos",
  phone: "0800 000 0000",
  brand: "Fubach Venture",
  legalName: "Ubamfrank International Ltd",
};

const escapeHtml = (s: string) =>
  String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] as string);

// Deterministic: toLocaleString depends on the runtime's locale data (the worker printed "₦1000")
const naira = (n: number) => {
  const [whole, frac] = Number(n).toFixed(2).split(".");
  return `₦${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${frac === "00" ? "" : `.${frac}`}`;
};

const q = (v: string) => encodeURIComponent(v);
const day = (iso?: string) => (iso ? iso.split("T")[0] : new Date().toISOString().split("T")[0]);

/** A problem a retry cannot fix: the task stops at once and a person looks at it. */
export class OrderNeedsReview extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OrderNeedsReview";
  }
}

function ok(data: any, what: string): any {
  if (!data || data.code !== 0) throw new Error(`${what} failed: ${data?.message ?? "no response from Zoho"}`);
  return data;
}

/** One line for the Zoho order so staff know how the customer gets the goods. */
export function fulfilmentNote(c: Customer, freeDelivery = false): string {
  if (c.fulfilment === "pickup") return `PICK UP from shop. Phone: ${c.phone || "-"}`;
  return `DELIVERY to ${[c.address, c.city].filter(Boolean).join(", ") || "-"}. ` +
    `WhatsApp: ${c.whatsapp || "-"} ` +
    (freeDelivery
      ? "(FREE DELIVERY: do not charge the customer; agree the time on WhatsApp)"
      : "(agree delivery price; customer pays driver on delivery)");
}

/** One short sentence for the customer's WhatsApp confirmation: what happens next. */
export function fulfilmentMessage(c: Customer, freeDelivery = false): string {
  if (c.fulfilment === "pickup") return `Your order will be ready to collect at our shop, ${SHOP.address}. We will tell you when.`;
  if (freeDelivery) return "Your delivery is free. We will message you here to agree the delivery time.";
  return "We will message you here to agree the delivery price and time. You pay the driver on delivery.";
}

export async function findOrCreateCustomer(call: ZohoCall, c: Customer): Promise<string> {
  const email = c.email.trim().toLowerCase();
  const found = ok(await call("GET", `/contacts?email_startswith=${q(email)}&filter_by=Status.Active`), "Find customer");
  const match = (found.contacts || []).find((x: any) => String(x.email || "").trim().toLowerCase() === email);
  if (match) return String(match.contact_id);

  const contact = (name: string) => ({
    contact_name: name,
    contact_type: "customer",
    billing_address: { address: c.address || "", city: c.city || "Lagos", country: "Nigeria" },
    contact_persons: [{
      first_name: c.name,
      email: c.email.trim(),
      phone: c.phone || "",
      mobile: c.whatsapp || c.phone || "",
      is_primary_contact: true,
    }],
  });

  let created = await call("POST", "/contacts", contact(c.name));
  if (created?.code !== 0 && /already exists/i.test(String(created?.message || ""))) {
    // Zoho contact names must be unique: keep the customer's name, make it unique with the email
    created = await call("POST", "/contacts", contact(`${c.name} (${c.email.trim()})`));
  }
  return String(ok(created, "Create customer").contact.contact_id);
}

/**
 * Find the record carrying this Paystack reference. Zoho filters by reference_number today
 * (checked live 17 Oct 2026), but it silently ignores some filters elsewhere, so every page is
 * checked and the match is confirmed here. Stops after 50 pages (10,000 records).
 */
async function findByReference(call: ZohoCall, path: string, listKey: string, ref: string, what: string): Promise<any> {
  for (let page = 1; page <= 50; page++) {
    const res = ok(await call("GET", `${path}?reference_number=${q(ref)}&page=${page}&per_page=200`), what);
    const match = (res[listKey] || []).find((r: any) => r.reference_number === ref);
    if (match) return match;
    if (!res.page_context?.has_more_page) return undefined;
  }
  throw new Error(`${what}: more than 50 pages of results for ${ref}. Needs manual review.`);
}

export async function findOrCreateSalesOrder(
  call: ZohoCall, customerId: string, items: CartItem[], ref: string, paidAt: string, note: string
): Promise<string> {
  let so = await findByReference(call, "/salesorders", "salesorders", ref, "Find sales order");

  if (!so) {
    so = ok(await call("POST", "/salesorders", {
      customer_id: customerId,
      date: day(paidAt),
      reference_number: ref,
      line_items: items.map((i) => ({ item_id: i.item_id, rate: i.price, quantity: i.quantity, description: i.description || "" })),
      notes: `Online order. Paystack ref: ${ref}\n${note}`,
    }), "Create sales order").salesorder;
  }

  if (so.status === "draft") ok(await call("POST", `/salesorders/${so.salesorder_id}/status/open`), "Confirm sales order");
  return String(so.salesorder_id);
}

/** The invoice is only marked sent once its total equals what the customer paid. */
export async function findOrCreateInvoice(call: ZohoCall, salesOrderId: string, paid: number, ref: string): Promise<string> {
  const so = ok(await call("GET", `/salesorders/${salesOrderId}`), "Read sales order").salesorder;
  const existing = (so?.invoices || [])[0];
  const invoiceId = existing
    ? String(existing.invoice_id)
    : String(ok(await call("POST", `/invoices/fromsalesorder?salesorder_id=${q(salesOrderId)}`), "Create invoice from sales order").invoice.invoice_id);

  const invoice = ok(await call("GET", `/invoices/${invoiceId}`), "Read invoice").invoice;
  if (Math.abs(Number(invoice.total) - paid) > 0.005) {
    throw new OrderNeedsReview(`Invoice total ${invoice.total} does not equal the ${paid} paid for ${ref}. Needs manual review.`);
  }
  if (invoice.status === "draft") ok(await call("POST", `/invoices/${invoiceId}/status/sent`), "Mark invoice sent");
  return invoiceId;
}

export async function findOrRecordPayment(
  call: ZohoCall, customerId: string, invoiceId: string, amount: number, ref: string, paidAt: string
): Promise<string> {
  const existing = await findByReference(call, "/customerpayments", "customerpayments", ref, "Find payment");
  if (existing) return String(existing.payment_id);

  return String(ok(await call("POST", "/customerpayments", {
    customer_id: customerId,
    payment_mode: "others",
    amount,
    date: day(paidAt),
    reference_number: ref,
    description: `Paystack online payment. Ref: ${ref}`,
    invoices: [{ invoice_id: invoiceId, amount_applied: amount }],
  }), "Record payment").payment.payment_id);
}

function invoiceEmailBody(p: PaymentPayload, invoiceNumber: string): string {
  const next = p.customer.fulfilment === "pickup"
    ? `You chose to pick up from our shop. We will tell you when your order is ready to collect at ${escapeHtml(SHOP.address)}.`
    : p.freeDelivery
      ? "You chose delivery, and your delivery is <b>free</b>. We will message you on WhatsApp to agree the delivery time."
      : "You chose delivery. We will message you on WhatsApp to agree the delivery price and time. You pay the driver after delivery.";
  return [
    `Dear ${escapeHtml(p.customer.name)},`,
    `Thank you for your order. We have received your payment of <b>${naira(p.amount)}</b> (Paystack reference ${escapeHtml(p.paystackRef)}).`,
    `Your invoice <b>${escapeHtml(invoiceNumber)}</b> is attached and marked <b>PAID</b>.`,
    next,
    `Returns must be made within 24 hours of purchase. Questions? Reply to this email or call ${SHOP.phone}.`,
    `${SHOP.brand}<br>A trading brand of ${SHOP.legalName}`,
  ].join("<br><br>");
}

/**
 * Email the paid invoice (PDF attached by Zoho) to the customer, with a copy (cc_mail_ids) to the
 * business addresses. Owner decision 11 Nov 2026 (replaces the 12 Oct "no CC" decision): CC
 * owner@example.com only (not shop@example.com), configurable with INVOICE_EMAIL_CC.
 * cc_mail_ids is always sent explicitly, so Zoho's template default never decides who is copied.
 * Sender: the default business user (shop@example.com), not the org email.
 * Never emails twice (is_emailed). A Zoho refusal is reported, not thrown: the order stays recorded.
 */
export async function emailPaidInvoice(
  call: ZohoCall, invoiceId: string, p: PaymentPayload, cc: string[] = DEFAULT_INVOICE_EMAIL_CC
): Promise<{ emailed: boolean; invoiceNumber: string; problem?: string }> {
  const invoice = ok(await call("GET", `/invoices/${invoiceId}`), "Read invoice").invoice;
  const invoiceNumber = String(invoice.invoice_number);
  if (invoice.is_emailed) return { emailed: true, invoiceNumber };

  const to = p.customer.email.trim();
  // No duplicates, and never CC the customer's own address
  const ccList = [...new Set(cc.map((x) => x.trim().toLowerCase()))].filter((x) => x && x !== to.toLowerCase());
  const res = await call("POST", `/invoices/${invoiceId}/email`, {
    to_mail_ids: [to],
    cc_mail_ids: ccList,
    subject: `Your ${SHOP.brand} invoice ${invoiceNumber} (paid). Order ${p.paystackRef}`,
    body: invoiceEmailBody(p, invoiceNumber),
  });
  if (res?.code !== 0) return { emailed: false, invoiceNumber, problem: String(res?.message || "Zoho did not send the email") };
  return { emailed: true, invoiceNumber };
}

/**
 * WhatsApp confirmation for delivery orders (the customer gave a WhatsApp number to be contacted on).
 * Sent at most once per order: a note on the invoice records that it went out.
 */
export async function notifyWhatsApp(
  call: ZohoCall, invoiceId: string, invoiceNumber: string, p: PaymentPayload, send?: Notifiers["whatsapp"]
): Promise<{ status: "sent" | "skipped" | "failed"; problem?: string }> {
  if (!send || !p.customer.whatsapp?.trim()) return { status: "skipped" };

  const comments = ok(await call("GET", `/invoices/${invoiceId}/comments`), "Read invoice notes").comments || [];
  if (comments.some((c: any) => String(c.description || "").includes(WHATSAPP_MARKER))) return { status: "sent" };

  let r: { sent: boolean; skipped?: boolean; id?: string; to?: string; problem?: string };
  try {
    r = await send(p.customer.whatsapp, {
      name: p.customer.name, invoiceNumber, amountText: naira(p.amount), ref: p.paystackRef, fulfilmentText: fulfilmentMessage(p.customer, p.freeDelivery === true),
    });
  } catch (e: any) {
    return { status: "failed", problem: String(e?.message || e) };
  }
  // Deliberately not sent (e.g. no approved template yet): nothing to note, a later run may send it
  if (!r.sent && r.skipped) return { status: "skipped", problem: r.problem };
  if (!r.sent) return { status: "failed", problem: r.problem || "WhatsApp not sent" };

  const note = await call("POST", `/invoices/${invoiceId}/comments`, {
    description: `${WHATSAPP_MARKER} to +${r.to || "?"} (message ${r.id || "?"}).`,
    show_comment_to_clients: false,
  });
  return note?.code === 0 ? { status: "sent" } : { status: "sent", problem: `Sent, but the invoice note failed: ${note?.message}` };
}

export async function recordOrderInZoho(
  call: ZohoCall, p: PaymentPayload, notifiers: Notifiers = {}, settings: OrderSettings = {}
): Promise<RecordedOrder> {
  if (!Array.isArray(p.cartItems) || p.cartItems.length === 0 || !p.customer?.email?.trim()) {
    throw new OrderNeedsReview(`Paid order ${p.paystackRef} has no cart items or customer email. Needs manual review.`);
  }

  const customerId = await findOrCreateCustomer(call, p.customer);
  const salesOrderId = await findOrCreateSalesOrder(call, customerId, p.cartItems, p.paystackRef, p.paidAt, fulfilmentNote(p.customer, p.freeDelivery === true));
  const invoiceId = await findOrCreateInvoice(call, salesOrderId, p.amount, p.paystackRef);

  const paymentId = await findOrRecordPayment(call, customerId, invoiceId, p.amount, p.paystackRef, p.paidAt);
  const email = await emailPaidInvoice(call, invoiceId, p, settings.invoiceEmailCc ?? DEFAULT_INVOICE_EMAIL_CC);
  const wa = await notifyWhatsApp(call, invoiceId, email.invoiceNumber, p, notifiers.whatsapp);
  return {
    customerId, salesOrderId, invoiceId, paymentId, paystackRef: p.paystackRef,
    invoiceEmailed: email.emailed,
    ...(email.problem ? { emailProblem: email.problem } : {}),
    whatsapp: wa.status,
    ...(wa.problem ? { whatsappProblem: wa.problem } : {}),
  };
}
