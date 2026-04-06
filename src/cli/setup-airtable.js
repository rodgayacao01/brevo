const { config } = require("../config");
const { desiredFields, ensureSchema, getBaseSchema } = require("../services/airtable-schema");

function printDesiredSchema() {
  console.log(`Target table: ${config.airtableTableName}`);
  for (const field of desiredFields()) {
    console.log(`${field.name}: ${field.type}`);
  }
}

async function inspectSchema() {
  const schema = await getBaseSchema();
  const table = (schema.tables || []).find((item) => item.name === config.airtableTableName);

  if (!table) {
    console.log(`Configured table ${config.airtableTableName} does not exist yet`);
    return;
  }

  console.log(`Found table ${table.name} (${table.id})`);
  for (const field of table.fields || []) {
    console.log(`${field.name}: ${field.type}`);
  }
}

async function main() {
  const command = process.argv[2] || "ensure";

  switch (command) {
    case "plan":
      printDesiredSchema();
      return;
    case "inspect":
      await inspectSchema();
      return;
    case "ensure": {
      const result = await ensureSchema();
      if (result.changes.length === 0) {
        console.log(`Schema already matches for table ${config.airtableTableName}`);
        return;
      }

      for (const change of result.changes) {
        console.log(change);
      }
      return;
    }
    default:
      console.log("Usage:");
      console.log("  node src/cli/setup-airtable.js plan");
      console.log("  node src/cli/setup-airtable.js inspect");
      console.log("  node src/cli/setup-airtable.js ensure");
      process.exitCode = 1;
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.stack || error.message : String(error);
  console.error(message);
  process.exitCode = 1;
});
