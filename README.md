# Daily Airtable to Brevo Email Sender

This app can run in two modes:

- Daily Airtable-driven sends through Brevo
- A webhook server that sends emails on demand through Brevo

## Requirements

- Node.js 18+
- A Brevo API key in `.env`
- Airtable API credentials and table metadata in `.env` if you want the daily Airtable workflow

## Airtable fields

Default Airtable field names:

- `Send Date`
- `Email`
- `Name`
- `Subject`
- `HTML`
- `Text`
- `Sent At`
- `Status`
- `Last Error`

You can rename any of them by setting the matching `AIRTABLE_*_FIELD` environment variable.

## Environment variables

Copy `.env.example` values into `.env` and fill in the missing values:

- `BREVO_API_KEY`
- `BREVO_SENDER_EMAIL`

Required only for Airtable mode:

- `AIRTABLE_API_KEY`
- `AIRTABLE_BASE_ID`
- `AIRTABLE_TABLE_NAME`

Optional settings:

- `BREVO_SENDER_NAME`
- `AIRTABLE_VIEW`
- `APP_TIMEZONE`
- `SCHEDULE_HOUR`
- `SCHEDULE_MINUTE`
- `PORT`
- `WEBHOOK_PATH`
- `WEBHOOK_SECRET`

## Run once

```bash
node src/jobs/run-daily-send.js
```

Or:

```bash
npm run send:daily
```

## Run as a long-lived daily scheduler

```bash
npm run schedule:daily
```

This keeps a Node process alive and triggers one send every day at `SCHEDULE_HOUR:SCHEDULE_MINUTE`.

## Recommended production setup

Prefer running `node src/jobs/run-daily-send.js` from a real scheduler such as cron, GitHub Actions, PM2, Railway, Render, or a VPS timer. That avoids duplicate long-running processes and is easier to monitor.

## Run the webhook server

```bash
npm run serve:webhook
```

Default behavior:

- Listens on `PORT=8787`
- Accepts `POST /webhooks/send-email`
- Exposes `GET /health`
- If `WEBHOOK_SECRET` is set, requires either `Authorization: Bearer <secret>` or `x-webhook-secret: <secret>`

Local default URLs:

- Health check: `http://localhost:8787/health`
- Webhook endpoint: `http://localhost:8787/webhooks/send-email`

## Webhook payload

Required fields:

- `to`: either one recipient object or an array of recipient objects
- `subject`
- One content field: `text`, `html`, `markdown`, or `body`

Optional fields:

- `cc`: either one recipient object or an array of recipient objects
- `bcc`: either one recipient object or an array of recipient objects

Recipient shape:

```json
{
  "email": "person@example.com",
  "name": "Person Name"
}
```

Examples:

Plain text:

```json
{
  "to": {
    "email": "person@example.com",
    "name": "Person Name"
  },
  "cc": {
    "email": "manager@example.com",
    "name": "Manager Name"
  },
  "bcc": {
    "email": "audit@example.com",
    "name": "Audit Name"
  },
  "subject": "Plain text email",
  "text": "Hello from the webhook."
}
```

HTML:

```json
{
  "to": [
    {
      "email": "person@example.com",
      "name": "Person Name"
    }
  ],
  "cc": {
    "email": "manager@example.com"
  },
  "subject": "HTML email",
  "html": "<h1>Hello</h1><p>This was sent from the webhook.</p>"
}
```

Markdown:

```json
{
  "to": {
    "email": "person@example.com"
  },
  "subject": "Markdown email",
  "markdown": "# Hello\n\nThis supports **Markdown** input."
}
```

Alternative generic body format:

```json
{
  "to": {
    "email": "person@example.com"
  },
  "subject": "Generic body",
  "format": "markdown",
  "body": "# Hello\n\nSent with the generic body field."
}
```

## cURL example

```bash
curl -X POST http://localhost:8787/webhooks/send-email \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-secret" \
  -d '{
    "to": { "email": "person@example.com", "name": "Person Name" },
    "subject": "Webhook test",
    "markdown": "# Hello\n\nThis came from Docker."
  }'
```

## Trigger the webhook

The webhook only accepts `POST` requests with a JSON body.

Required:

- `to`
- `subject`
- At least one of `text`, `html`, `markdown`, or `body`

Optional:

- `cc`
- `bcc`

Trigger it with plain text:

```bash
curl -X POST http://localhost:8787/webhooks/send-email \
  -H "Content-Type: application/json" \
  -d '{
    "to": { "email": "person@example.com", "name": "Person Name" },
    "cc": { "email": "manager@example.com", "name": "Manager Name" },
    "bcc": { "email": "audit@example.com", "name": "Audit Name" },
    "subject": "Plain text test",
    "text": "Hello from the webhook."
  }'
```

Trigger it with Markdown:

```bash
curl -X POST http://localhost:8787/webhooks/send-email \
  -H "Content-Type: application/json" \
  -d '{
    "to": { "email": "person@example.com" },
    "subject": "Markdown test",
    "markdown": "# Hello\n\nThis supports **Markdown**."
  }'
```

Trigger it with HTML:

```bash
curl -X POST http://localhost:8787/webhooks/send-email \
  -H "Content-Type: application/json" \
  -d '{
    "to": { "email": "person@example.com" },
    "subject": "HTML test",
    "html": "<h1>Hello</h1><p>This was sent as HTML.</p>"
  }'
```

If `WEBHOOK_SECRET` is configured, include one of these headers:

```bash
-H "Authorization: Bearer your-secret"
```

or:

```bash
-H "x-webhook-secret: your-secret"
```

## Docker

Build:

```bash
docker build -t freelancing-system .
```

Run:

```bash
docker run --rm -p 8787:8787 \
  -e BREVO_API_KEY=your-brevo-api-key \
  -e BREVO_SENDER_EMAIL=sender@example.com \
  -e BREVO_SENDER_NAME="Your Sender Name" \
  -e WEBHOOK_SECRET=your-secret \
  freelancing-system
```

Or use Docker Compose with your local `.env` loaded automatically:

```bash
docker compose up --build -d
```

That uses [docker-compose.yml](/Users/rodgayacao/Developer/freelancing-system/docker-compose.yml), which reads secrets from your untracked `.env` file and exposes the app on `PORT` or `8787` by default.
