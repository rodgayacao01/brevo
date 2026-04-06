const { config, assertAirtableConfig } = require("../config");
const { normalizeAirtableDate, formatDateInTimezone, formatTimestampInTimezone } = require("../utils/date");

function airtableUrl(recordId = "") {
  const tablePath = encodeURIComponent(config.airtableTableName);
  const recordPath = recordId ? `/${recordId}` : "";
  return `https://api.airtable.com/v0/${config.airtableBaseId}/${tablePath}${recordPath}`;
}

function airtableHeaders() {
  return {
    Authorization: `Bearer ${config.airtableApiKey}`,
    "Content-Type": "application/json"
  };
}

async function fetchTodayRecords() {
  assertAirtableConfig();
  const today = formatDateInTimezone(new Date(), config.timezone);
  const params = new URLSearchParams();

  if (config.airtableView) {
    params.set("view", config.airtableView);
  }

  const formula = [
    `IS_SAME({${config.fields.sendDate}}, '${today}', 'day')`,
    `{${config.fields.toEmail}} != BLANK()`,
    `OR({${config.fields.sentAt}} = BLANK(), {${config.fields.sentAt}} = '')`
  ].join(", ");

  params.set("filterByFormula", `AND(${formula})`);

  const response = await fetch(`${airtableUrl()}?${params.toString()}`, {
    headers: airtableHeaders()
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Airtable fetch failed (${response.status}): ${message}`);
  }

  const payload = await response.json();
  const records = Array.isArray(payload.records) ? payload.records : [];

  return records.filter((record) => {
    const sendDateValue = record.fields?.[config.fields.sendDate];
    return normalizeAirtableDate(sendDateValue, config.timezone) === today;
  });
}

async function listRecords() {
  assertAirtableConfig();
  const records = [];
  let offset = "";

  do {
    const params = new URLSearchParams();
    if (config.airtableView) {
      params.set("view", config.airtableView);
    }
    if (offset) {
      params.set("offset", offset);
    }

    const response = await fetch(`${airtableUrl()}?${params.toString()}`, {
      headers: airtableHeaders()
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(`Airtable list failed (${response.status}): ${message}`);
    }

    const payload = await response.json();
    if (Array.isArray(payload.records)) {
      records.push(...payload.records);
    }
    offset = payload.offset || "";
  } while (offset);

  return records;
}

async function markRecordSent(recordId) {
  const sentAt = formatTimestampInTimezone(new Date(), config.timezone);

  const fields = {};
  fields[config.fields.sentAt] = sentAt;
  fields[config.fields.status] = "Sent";
  fields[config.fields.error] = "";

  return updateRecord(recordId, fields);
}

async function markRecordFailed(recordId, errorMessage) {
  const fields = {};
  fields[config.fields.status] = "Failed";
  fields[config.fields.error] = errorMessage.slice(0, 1000);

  return updateRecord(recordId, fields);
}

async function updateRecord(recordId, fields) {
  assertAirtableConfig();
  const response = await fetch(airtableUrl(recordId), {
    method: "PATCH",
    headers: airtableHeaders(),
    body: JSON.stringify({ fields })
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Airtable update failed (${response.status}): ${message}`);
  }

  return response.json();
}

async function createRecords(records) {
  assertAirtableConfig();
  const created = [];

  for (let index = 0; index < records.length; index += 10) {
    const batch = records.slice(index, index + 10).map((fields) => ({ fields }));
    const response = await fetch(airtableUrl(), {
      method: "POST",
      headers: airtableHeaders(),
      body: JSON.stringify({ records: batch })
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(`Airtable create failed (${response.status}): ${message}`);
    }

    const payload = await response.json();
    if (Array.isArray(payload.records)) {
      created.push(...payload.records);
    }
  }

  return created;
}

async function deleteRecords(recordIds) {
  assertAirtableConfig();
  const deleted = [];

  for (let index = 0; index < recordIds.length; index += 10) {
    const params = new URLSearchParams();
    for (const recordId of recordIds.slice(index, index + 10)) {
      params.append("records[]", recordId);
    }

    const response = await fetch(`${airtableUrl()}?${params.toString()}`, {
      method: "DELETE",
      headers: airtableHeaders()
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(`Airtable delete failed (${response.status}): ${message}`);
    }

    const payload = await response.json();
    if (Array.isArray(payload.records)) {
      deleted.push(...payload.records);
    }
  }

  return deleted;
}

module.exports = {
  fetchTodayRecords,
  listRecords,
  createRecords,
  deleteRecords,
  updateRecord,
  markRecordSent,
  markRecordFailed
};
