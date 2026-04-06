const { config } = require("../config");
const { runDailySend } = require("./run-daily-send");
const { formatDateInTimezone } = require("../utils/date");

function getTimePartsInTimezone(date) {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: config.timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });

  const parts = formatter.formatToParts(date);
  const values = Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));

  return {
    hour: Number.parseInt(values.hour, 10),
    minute: Number.parseInt(values.minute, 10)
  };
}

let lastRunDate = "";

async function tick() {
  const now = new Date();
  const today = formatDateInTimezone(now, config.timezone);
  const parts = getTimePartsInTimezone(now);

  if (parts.hour !== config.scheduleHour || parts.minute !== config.scheduleMinute || lastRunDate === today) {
    return;
  }

  lastRunDate = today;
  console.log(`Launching daily email send for ${today} in ${config.timezone}`);

  try {
    await runDailySend();
  } catch (error) {
    const message = error instanceof Error ? error.stack || error.message : String(error);
    console.error(message);
  }
}

function schedule() {
  console.log(
    `Scheduler watching for ${config.scheduleHour.toString().padStart(2, "0")}:${config.scheduleMinute
      .toString()
      .padStart(2, "0")} in ${config.timezone}`
  );

  tick().catch((error) => {
    const message = error instanceof Error ? error.stack || error.message : String(error);
    console.error(message);
  });

  setInterval(() => {
    tick().catch((error) => {
      const message = error instanceof Error ? error.stack || error.message : String(error);
      console.error(message);
    });
  }, 30_000);
}

schedule();
