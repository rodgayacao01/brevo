const { config } = require("../config");

function metadataHeaders() {
  return {
    Authorization: `Bearer ${config.airtableApiKey}`,
    "Content-Type": "application/json"
  };
}

function schemaUrl(path = "") {
  return `https://api.airtable.com/v0/meta/bases/${config.airtableBaseId}${path}`;
}

function desiredFields() {
  return [
    { name: config.fields.sendDate, type: "date", options: { dateFormat: { name: "iso" } } },
    { name: config.fields.toEmail, type: "email" },
    { name: config.fields.toName, type: "singleLineText" },
    { name: config.fields.subject, type: "singleLineText" },
    { name: config.fields.html, type: "multilineText" },
    { name: config.fields.text, type: "multilineText" },
    {
      name: config.fields.sentAt,
      type: "dateTime",
      options: {
        dateFormat: { name: "iso" },
        timeFormat: { name: "24hour" },
        timeZone: config.timezone
      }
    },
    { name: config.fields.status, type: "singleLineText" },
    { name: config.fields.error, type: "multilineText" }
  ];
}

async function getBaseSchema() {
  const response = await fetch(schemaUrl("/tables"), {
    headers: metadataHeaders()
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Airtable schema fetch failed (${response.status}): ${message}`);
  }

  return response.json();
}

function findTableByName(schema, tableName) {
  return (schema.tables || []).find((table) => table.name === tableName);
}

async function createTable() {
  const fields = desiredFields();
  const primaryField = fields[0];
  const response = await fetch(schemaUrl("/tables"), {
    method: "POST",
    headers: metadataHeaders(),
    body: JSON.stringify({
      name: config.airtableTableName,
      fields: [
        {
          name: primaryField.name,
          type: primaryField.type,
          ...(primaryField.options ? { options: primaryField.options } : {})
        }
      ]
    })
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Airtable table create failed (${response.status}): ${message}`);
  }

  return response.json();
}

async function createField(tableId, field) {
  const response = await fetch(schemaUrl(`/tables/${tableId}/fields`), {
    method: "POST",
    headers: metadataHeaders(),
    body: JSON.stringify({
      name: field.name,
      type: field.type,
      ...(field.options ? { options: field.options } : {})
    })
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`Airtable field create failed (${response.status}): ${message}`);
  }

  return response.json();
}

async function ensureSchema() {
  let schema = await getBaseSchema();
  let table = findTableByName(schema, config.airtableTableName);
  const changes = [];

  if (!table) {
    const createdTable = await createTable();
    changes.push(`created table ${config.airtableTableName}`);
    schema = await getBaseSchema();
    table = findTableByName(schema, createdTable.name || config.airtableTableName);
  }

  if (!table) {
    throw new Error(`Unable to find table ${config.airtableTableName} after creation`);
  }

  const existingFields = new Map((table.fields || []).map((field) => [field.name, field]));
  for (const field of desiredFields()) {
    if (!existingFields.has(field.name)) {
      await createField(table.id, field);
      changes.push(`created field ${field.name}`);
    }
  }

  return {
    table,
    changes
  };
}

module.exports = {
  desiredFields,
  getBaseSchema,
  ensureSchema
};
