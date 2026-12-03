# Proposed WhatsApp order confirmation template (Fubach Venture)

Status: **PROPOSAL, not submitted.** Francis submits it in Meta (WhatsApp Manager >
Message templates > Create template). Once Meta approves it, set the worker's env vars
(below) in Trigger.dev Production and redeploy. Until then the worker sends no WhatsApp.

## Template settings

| Field | Value |
| --- | --- |
| Name | `fubach_order_confirmation` |
| Category | Utility |
| Language | English (`en`) |
| Header (text, optional) | `Order confirmed` |
| Footer (optional) | `Fubach Venture, Ajah, Lagos` |
| Buttons | none |

## Body

```
Hello {{1}}, thank you for shopping with Fubach Venture. Your payment is in. Invoice {{2}} for {{3}} is now paid. {{4}} Questions? Just reply here or call 0800 000 0000.
```

| Variable | Meaning | Sample value for Meta |
| --- | --- | --- |
| `{{1}}` | Customer name | `Ada` |
| `{{2}}` | Invoice / order number | `INV-000035` |
| `{{3}}` | Amount paid | `₦45,000` |
| `{{4}}` | Delivery or pickup note | `We will message you here to agree the delivery price and time. You pay the driver on delivery.` |

The worker fills `{{4}}` with one of these (from `fulfilmentMessage` in `src/zoho-order.ts`):

- Delivery: `We will message you here to agree the delivery price and time. You pay the driver on delivery.`
- Free delivery (Ajah, ₦1,000,000 or more): `Your delivery is free. We will message you here to agree the delivery time.`
- Pickup: `Your order will be ready to collect at our shop, 1 Sample Street, Ajah, Lagos. We will tell you when.`

Example of what the customer sees:

> **Order confirmed**
> Hello Ada, thank you for shopping with Fubach Venture. Your payment is in. Invoice INV-000035 for ₦45,000 is now paid. We will message you here to agree the delivery price and time. You pay the driver on delivery. Questions? Just reply here or call 0800 000 0000.
> _Fubach Venture, Ajah, Lagos_

Why it should pass Meta review as Utility: it confirms a specific paid order, has no
promotion or discount, no variable at the start or end of the body, and the variables are
numbered in the order they appear.

## Worker settings after approval (Trigger.dev Production)

```
WHATSAPP_ORDER_TEMPLATE=fubach_order_confirmation
WHATSAPP_TEMPLATE_LANG=en
WHATSAPP_TEMPLATE_PARAMS=name,invoice,amount,fulfilment
```

If Meta approves it under a different language code (e.g. `en_US`), use that exact code.
If the approved wording uses different variables, change `WHATSAPP_TEMPLATE_PARAMS`
(allowed: `name, invoice, amount, ref, fulfilment`, in `{{1}}, {{2}}, ...` order). No code change.
