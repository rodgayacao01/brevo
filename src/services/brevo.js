const { config, assertBrevoConfig } = require("../config");

function normalizeRecipients(input) {
  const recipients = Array.isArray(input) ? input : [input];

  return recipients.map((recipient, index) => {
    if (!recipient || typeof recipient !== "object") {
      throw new Error(`Recipient ${index + 1} must be an object with an email`);
    }

    const email = typeof recipient.email === "string" ? recipient.email.trim() : "";
    const name = typeof recipient.name === "string" ? recipient.name.trim() : "";

    if (!email) {
      throw new Error(`Recipient ${index + 1} is missing email`);
    }

    return {
      email,
      ...(name ? { name } : {})
    };
  });
}

async function sendEmail({
  to,
  cc,
  bcc,
  subject,
  htmlContent = "",
  textContent = ""
}) {
  assertBrevoConfig();

  if (!to) {
    throw new Error("Missing recipient");
  }

  if (!subject) {
    throw new Error("Missing subject");
  }

  if (!htmlContent && !textContent) {
    throw new Error("Email needs HTML or Text content");
  }

  const payload = {
    sender: {
      email: config.senderEmail
    },
    to: normalizeRecipients(to),
    subject
  };

  if (cc) {
    payload.cc = normalizeRecipients(cc);
  }

  if (bcc) {
    payload.bcc = normalizeRecipients(bcc);
  }

  if (config.senderName) {
    payload.sender.name = config.senderName;
  }

  if (htmlContent) {
    payload.htmlContent = htmlContent;
  }

  if (textContent) {
    payload.textContent = textContent;
  }

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": config.brevoApiKey,
      "content-type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Brevo send failed (${response.status}): ${message}`);
  }

  return response.json();
}

async function sendEmailFromRecord(record) {
  const fields = record.fields || {};
  const toEmail = fields[config.fields.toEmail];
  const toName = fields[config.fields.toName];

  return sendEmail({
    to: {
      email: toEmail,
      ...(toName ? { name: toName } : {})
    },
    subject: fields[config.fields.subject],
    htmlContent: fields[config.fields.html],
    textContent: fields[config.fields.text]
  });
}

module.exports = { sendEmail, sendEmailFromRecord };
