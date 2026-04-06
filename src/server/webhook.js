const http = require("node:http");
const { config } = require("../config");
const { sendEmail } = require("../services/brevo");

const MAX_BODY_BYTES = 1024 * 1024;

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let rawBody = "";
    let bodySize = 0;

    request.on("data", (chunk) => {
      bodySize += chunk.length;
      if (bodySize > MAX_BODY_BYTES) {
        reject(httpError(413, "Request body is too large"));
        request.destroy();
        return;
      }

      rawBody += chunk.toString("utf8");
    });

    request.on("end", () => {
      if (!rawBody) {
        reject(httpError(400, "Request body is required"));
        return;
      }

      try {
        resolve(JSON.parse(rawBody));
      } catch (error) {
        reject(httpError(400, "Request body must be valid JSON"));
      }
    });

    request.on("error", (error) => {
      reject(error);
    });
  });
}

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderMarkdown(markdown) {
  const escaped = escapeHtml(markdown).replace(/\r\n/g, "\n");
  const blocks = escaped.split(/\n{2,}/).map((block) => block.trim()).filter(Boolean);

  const htmlBlocks = blocks.map((block) => {
    let line = block.replace(/\n/g, "<br>");
    line = line.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    line = line.replace(/\*(.+?)\*/g, "<em>$1</em>");
    line = line.replace(/`(.+?)`/g, "<code>$1</code>");
    line = line.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>');
    return `<p>${line}</p>`;
  });

  return htmlBlocks.join("\n");
}

function normalizeTextContent(value) {
  return typeof value === "string" ? value.trim() : "";
}

function buildEmailPayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw httpError(400, "Request body must be a JSON object");
  }

  const to = payload.to || payload.recipient;
  const cc = payload.cc;
  const bcc = payload.bcc;
  const subject = normalizeTextContent(payload.subject);
  const directText = normalizeTextContent(payload.text);
  const directHtml = normalizeTextContent(payload.html);
  const directMarkdown = normalizeTextContent(payload.markdown);
  const body = typeof payload.body === "string" ? payload.body : "";
  const format = normalizeTextContent(payload.format || "text").toLowerCase();

  let textContent = directText;
  let htmlContent = directHtml;

  if (directMarkdown) {
    textContent = textContent || directMarkdown;
    htmlContent = htmlContent || renderMarkdown(directMarkdown);
  }

  if (body) {
    if (format === "html") {
      htmlContent = htmlContent || body;
    } else if (format === "markdown" || format === "md") {
      textContent = textContent || body;
      htmlContent = htmlContent || renderMarkdown(body);
    } else {
      textContent = textContent || body;
    }
  }

  if (!to) {
    throw httpError(400, "Missing required field: to");
  }

  if (!subject) {
    throw httpError(400, "Missing required field: subject");
  }

  if (!textContent && !htmlContent) {
    throw httpError(
      400,
      "Provide content using text, html, markdown, or body with format=text|html|markdown"
    );
  }

  return {
    to,
    cc,
    bcc,
    subject,
    textContent,
    htmlContent
  };
}

function isAuthorized(request) {
  if (!config.webhookSecret) {
    return true;
  }

  const authHeader = request.headers.authorization || "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice("Bearer ".length).trim() : "";
  const headerSecret = request.headers["x-webhook-secret"];

  return bearerToken === config.webhookSecret || headerSecret === config.webhookSecret;
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify(payload));
}

async function handleWebhook(request, response) {
  if (!isAuthorized(request)) {
    sendJson(response, 401, { ok: false, error: "Unauthorized" });
    return;
  }

  const payload = await readJsonBody(request);
  const email = buildEmailPayload(payload);
  const result = await sendEmail(email);

  sendJson(response, 200, {
    ok: true,
    messageId: result.messageId || null
  });
}

function createServer() {
  return http.createServer((request, response) => {
    const requestUrl = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);

    if (request.method === "GET" && requestUrl.pathname === "/health") {
      sendJson(response, 200, { ok: true });
      return;
    }

    if (request.method === "POST" && requestUrl.pathname === config.webhookPath) {
      handleWebhook(request, response).catch((error) => {
        const statusCode = error.statusCode || 500;
        const message = error instanceof Error ? error.message : String(error);
        if (statusCode >= 500) {
          console.error(message);
        }
        sendJson(response, statusCode, { ok: false, error: message });
      });
      return;
    }

    sendJson(response, 404, { ok: false, error: "Not found" });
  });
}

function startWebhookServer() {
  const server = createServer();
  server.listen(config.port, () => {
    console.log(`Webhook server listening on port ${config.port}`);
    console.log(`POST ${config.webhookPath}`);
  });
  return server;
}

if (require.main === module) {
  startWebhookServer();
}

module.exports = { createServer, startWebhookServer, renderMarkdown, buildEmailPayload };
