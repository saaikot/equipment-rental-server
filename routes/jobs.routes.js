// routes/jobs.routes.js
const router = require("express").Router();
const { completeBookings } = require("../jobs/completeBookings");

// GET /jobs/complete-bookings  (Vercel Cron calls this once a day)
router.get("/complete-bookings", async (req, res) => {
  // Only the caller who knows CRON_SECRET is allowed. Anyone else gets 401.
  if (!process.env.CRON_SECRET || req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).send({ message: "Unauthorized" });
  }
  try {
    const count = await completeBookings();
    res.send({ completed: count });
  } catch (error) {
    res.status(500).send({ message: "Cron job failed" });
  }
});

module.exports = router;