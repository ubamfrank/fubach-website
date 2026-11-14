# Fubach Website

This is the code behind **[fubachventure.com](https://fubachventure.com)**, the online shop of Fubach Venture, a building-materials business in Lagos, Nigeria.

The site went live in October 2026. Customers can browse products, pay online, and get an invoice automatically.

## How I built it

I built this site by directing AI coding tools, mainly **Claude** and **Antigravity**.
I planned the features, gave the instructions, tested the results, and decided what to keep.
Debugging and updates are done with Claude.

## What it does

- **Product catalogue and checkout.** Products, prices and categories come from Zoho Books. Customers add items to a cart and check out.
- **Online payments with Paystack.** The server starts each payment, checks it with Paystack, and accepts Paystack webhooks only when the signature is valid.
- **Payment to invoice, automatically.** After a payment is confirmed, a background job creates the customer, a sales order, an invoice and the payment record in Zoho Books, then emails the paid invoice.
- **WhatsApp order confirmation.** The same job can send the customer an approved WhatsApp message through the WhatsApp Cloud API.
- **AI customer-service chat.** A Claude-powered assistant on the site answers questions about products, delivery and order status, and hands the chat to a person when needed.
- **WhatsApp chatbot (Zim).** A separate Python bot that chats with customers on WhatsApp and books delivery slots in Cal.com. It is tested and runs apart from the store.
- **Contact form** with spam protection and rate limits, plus a blog, FAQ and policy pages.

## Payment-to-invoice flow

```mermaid
flowchart LR
    A[Customer pays at checkout] --> B[Paystack]
    B -->|verify call or signed webhook| C[Next.js API route]
    C -->|re-checks payment with Paystack| C
    C -->|starts background task| D[Trigger.dev task: process-payment]
    D --> E[Zoho Books: customer]
    E --> F[Sales order]
    F --> G[Invoice]
    G --> H[Payment recorded]
    H --> I[Paid invoice emailed]
    H --> J[WhatsApp confirmation]
```

Each step is safe to retry. If a step runs twice, it reuses what was already created, so the same order is never recorded or invoiced twice.

## Tech stack

| Part | Tools |
| --- | --- |
| Store (`store/`) | Next.js 16, React 19, JavaScript, CSS Modules |
| Payments | Paystack API (initialize, verify, HMAC-SHA512 webhook) |
| Accounting | Zoho Books API (OAuth refresh token) |
| Background jobs (`automation/`) | Trigger.dev v4, TypeScript |
| Messaging | WhatsApp Cloud API (Meta), nodemailer (SMTP) |
| AI assistant | Anthropic Claude SDK |
| WhatsApp bot (`whatsapp-bot/`) | Python, FastAPI, OpenRouter, Cal.com API, SQLite |
| Hosting | Docker, Caddy (HTTPS), a Linux VPS |
| Tests | Node test runner, pytest |

## Project layout

```
store/          Next.js shop: pages, API routes, Paystack, Zoho, support chat
automation/     Trigger.dev task: paid order -> Zoho Books invoice -> WhatsApp
whatsapp-bot/   Zim, the WhatsApp chatbot (Python)
```

## Run it locally

You need Node.js 20 or newer (and Python 3.11+ for the bot). Use test keys only.

```bash
# Store
cd store
cp .env.example .env.local      # fill in your own test keys
npm install
npm run check:env               # lists missing settings, never prints values
npm run dev                     # http://localhost:3000
npm test

# Background jobs
cd ../automation
cp .env.example .env
npm install
npm test
npx trigger.dev dev              # needs your own Trigger.dev project

# WhatsApp bot
cd ../whatsapp-bot
cp .env.example .env
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt pytest
python -m pytest tests
uvicorn app:app --port 8000
```

Without real keys the store still builds and runs, using the sample catalogue in `store/src/data/zoho-catalog.json`.

## Privacy and security

- No secrets are in this repository. Every key is read from environment variables, and each `.env.example` holds placeholders only.
- No customer data, orders, invoices or bank details are included.
- Phone numbers, emails, the street address and account IDs are replaced with sample values.
- Tests use fake data and fake services, so they never call Paystack, Zoho or Meta.
- This repo has a fresh history. It was scanned with gitleaks and trufflehog before publishing.
