// jobs/completeBookings.js
const cron = require("node-cron");
const { getDB } = require("../config/db");

// The work itself: confirmed bookings whose end date has passed become "completed"
async function completeBookings() {
  const result = await getDB().collection("bookings").updateMany(
    { bookingStatus: "confirmed", endDate: { $lt: new Date() } },
    { $set: { bookingStatus: "completed" } }
  );
  console.log(`Cron: ${result.modifiedCount} booking(s) marked completed`);
  return result.modifiedCount;
}

// Runs every day at midnight (only works while the server process keeps running, so locally)
function startCron() {
  cron.schedule("0 0 * * *", () =>
    completeBookings().catch((error) => console.error("Cron error:", error.message))
  );
}

module.exports = { completeBookings, startCron };