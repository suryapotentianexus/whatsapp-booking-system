# WhatsApp Booking System Runbook

This runbook helps you resume development quickly and run the core processes in a predictable order.

## 1) Prerequisites

- Node.js 18+
- npm 9+
- `.env` file with WhatsApp Cloud API credentials

Install dependencies:

```bash
npm install
```

## 2) Required environment variables

Create a `.env` file in the repo root with:

```bash
WHATSAPP_API_TOKEN=your_meta_whatsapp_token
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
<<<<<<< HEAD
WHATSAPP_VERIFY_TOKEN=your_webhook_verify_token
=======
>>>>>>> origin/main
PORT=3000
```

> `PORT` is optional (defaults to `3000`).

## 3) Build and run commands

### Type-check + compile

```bash
npm run build
```

### Run API server (webhook + health)

```bash
npm run dev:server
```

Endpoints:
- `GET /health`
- `POST /webhook`

### Run reminder worker

In a second terminal:

```bash
npm run dev:worker
```

The worker checks upcoming bookings every 5 minutes and sends reminders for appointments within the next 60 minutes.

### Run local chat simulation CLI

```bash
npm run dev:cli
```

Use this when iterating conversation logic without calling WhatsApp APIs.

## 4) Verification commands

Run both verification scripts:

```bash
npm run verify
```

Or run individually:

```bash
npm run verify:fixes
npm run verify:double-booking
```

## 5) Suggested startup order for active development

1. `npm run dev:server`
2. `npm run dev:worker` (optional while iterating reminders)
3. `npm run dev:cli` (optional while iterating message flow)

## 6) Data files used by the app

- `data/bookings.json` — confirmed/cancelled bookings
- `data/conversations.json` — per-phone conversation state

Back up these files before large test sessions if you want to preserve historical records.
