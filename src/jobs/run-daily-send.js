const { config } = require("../config");
const { fetchTodayRecords, markRecordSent, markRecordFailed } = require("../services/airtable");
const { sendEmailFromRecord } = require("../services/brevo");
const { formatDateInTimezone } = require("../utils/date");

async function runDailySend() {
  const today = formatDateInTimezone(new Date(), config.timezone);
  console.log(`Checking Airtable for records with ${config.fields.sendDate} = ${today} (${config.timezone})`);

  const records = await fetchTodayRecords();
  console.log(`Found ${records.length} record(s) ready to send`);

  let sent = 0;
  let failed = 0;

  for (const record of records) {
    try {
      const result = await sendEmailFromRecord(record);
      await markRecordSent(record.id);
      sent += 1;
      console.log(`Sent record ${record.id} with Brevo messageId ${result.messageId || "unknown"}`);
    } catch (error) {
      failed += 1;
      const message = error instanceof Error ? error.message : String(error);
      try {
        await markRecordFailed(record.id, message);
      } catch (updateError) {
        const updateMessage = updateError instanceof Error ? updateError.message : String(updateError);
        console.error(`Failed to update Airtable for record ${record.id}: ${updateMessage}`);
      }
      console.error(`Failed record ${record.id}: ${message}`);
    }
  }

  console.log(`Finished daily send. Sent: ${sent}, Failed: ${failed}`);
}

if (require.main === module) {
  runDailySend().catch((error) => {
    const message = error instanceof Error ? error.stack || error.message : String(error);
    console.error(message);
    process.exitCode = 1;
  });
}

module.exports = { runDailySend };
