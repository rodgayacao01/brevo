const fs = require("node:fs");
const path = require("node:path");

loadEnvFile();

function loadEnvFile() {
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) {
    return;
  }

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }

    const equalsIndex = line.indexOf("=");
    if (equalsIndex === -1) {
      continue;
    }

    const key = line.slice(0, equalsIndex).trim();
    let value = line.slice(equalsIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optionalEnv(name, fallback = "") {
  return process.env[name] || fallback;
}

function optionalInt(name, fallback) {
  const value = process.env[name];
  if (!value) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) {
    throw new Error(`Environment variable ${name} must be an integer`);
  }
  return parsed;
}

const config = {
  brevoApiKey: optionalEnv("BREVO_API_KEY"),
  airtableApiKey: optionalEnv("AIRTABLE_API_KEY"),
  airtableBaseId: optionalEnv("AIRTABLE_BASE_ID"),
  airtableTableName: optionalEnv("AIRTABLE_TABLE_NAME"),
  airtableView: optionalEnv("AIRTABLE_VIEW"),
  senderEmail: optionalEnv("BREVO_SENDER_EMAIL"),
  senderName: optionalEnv("BREVO_SENDER_NAME"),
  timezone: optionalEnv("APP_TIMEZONE", "Asia/Manila"),
  scheduleHour: optionalInt("SCHEDULE_HOUR", 9),
  scheduleMinute: optionalInt("SCHEDULE_MINUTE", 0),
  port: optionalInt("PORT", 8787),
  webhookPath: optionalEnv("WEBHOOK_PATH", "/webhooks/send-email"),
  webhookSecret: optionalEnv("WEBHOOK_SECRET"),
  fields: {
    sendDate: optionalEnv("AIRTABLE_SEND_DATE_FIELD", "Send Date"),
    toEmail: optionalEnv("AIRTABLE_TO_EMAIL_FIELD", "Email"),
    toName: optionalEnv("AIRTABLE_TO_NAME_FIELD", "Name"),
    subject: optionalEnv("AIRTABLE_SUBJECT_FIELD", "Subject"),
    html: optionalEnv("AIRTABLE_HTML_FIELD", "HTML"),
    text: optionalEnv("AIRTABLE_TEXT_FIELD", "Text"),
    sentAt: optionalEnv("AIRTABLE_SENT_AT_FIELD", "Sent At"),
    status: optionalEnv("AIRTABLE_STATUS_FIELD", "Status"),
    error: optionalEnv("AIRTABLE_ERROR_FIELD", "Last Error")
  }
};

function assertBrevoConfig() {
  requireEnv("BREVO_API_KEY");
  requireEnv("BREVO_SENDER_EMAIL");
}

function assertAirtableConfig() {
  requireEnv("AIRTABLE_API_KEY");
  requireEnv("AIRTABLE_BASE_ID");
  requireEnv("AIRTABLE_TABLE_NAME");
}

module.exports = { config, assertBrevoConfig, assertAirtableConfig };
