const { config } = require("../config");
const { createRecords, deleteRecords, listRecords, updateRecord } = require("../services/airtable");
const { formatDateInTimezone } = require("../utils/date");

function usage() {
  console.log("Usage:");
  console.log("  node src/cli/manage-airtable.js list");
  console.log("  node src/cli/manage-airtable.js delete-all");
  console.log("  node src/cli/manage-airtable.js replace-sample");
  console.log("  node src/cli/manage-airtable.js upsert-sample");
}

function buildSampleFields() {
  const today = formatDateInTimezone(new Date(), config.timezone);

  return {
    [config.fields.sendDate]: today,
    [config.fields.toEmail]: config.senderEmail,
    [config.fields.toName]: config.senderName || "Test Recipient",
    [config.fields.subject]: `Test send for ${today}`,
    [config.fields.html]: `<p>This is a test email scheduled for ${today}.</p>`,
    [config.fields.text]: `This is a test email scheduled for ${today}.`,
    [config.fields.status]: "Queued",
    [config.fields.error]: ""
  };
}

async function handleList() {
  const records = await listRecords();
  console.log(`Found ${records.length} Airtable record(s)`);
  for (const record of records) {
    const fields = record.fields || {};
    console.log(JSON.stringify({
      id: record.id,
      sendDate: fields[config.fields.sendDate],
      email: fields[config.fields.toEmail],
      subject: fields[config.fields.subject],
      status: fields[config.fields.status],
      sentAt: fields[config.fields.sentAt]
    }));
  }
}

async function handleDeleteAll() {
  const records = await listRecords();
  if (records.length === 0) {
    console.log("No Airtable records to delete");
    return;
  }

  await deleteRecords(records.map((record) => record.id));
  console.log(`Deleted ${records.length} Airtable record(s)`);
}

async function handleReplaceSample() {
  await handleDeleteAll();
  const created = await createRecords([buildSampleFields()]);
  console.log(`Created ${created.length} sample Airtable record(s)`);
}

async function handleUpsertSample() {
  const records = await listRecords();
  const sampleFields = buildSampleFields();
  const existing = records.find((record) => {
    const fields = record.fields || {};
    return fields[config.fields.toEmail] === sampleFields[config.fields.toEmail];
  });

  if (existing) {
    await updateRecord(existing.id, sampleFields);
    console.log(`Updated sample Airtable record ${existing.id}`);
    return;
  }

  const created = await createRecords([sampleFields]);
  console.log(`Created ${created.length} sample Airtable record(s)`);
}

async function main() {
  const command = process.argv[2];

  switch (command) {
    case "list":
      await handleList();
      return;
    case "delete-all":
      await handleDeleteAll();
      return;
    case "replace-sample":
      await handleReplaceSample();
      return;
    case "upsert-sample":
      await handleUpsertSample();
      return;
    default:
      usage();
      process.exitCode = 1;
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.stack || error.message : String(error);
  console.error(message);
  process.exitCode = 1;
});
