// routes/analytics.routes.js
const router = require("express").Router();
const { getDB } = require("../config/db");
const { verifyToken, verifyOwner, verifyAdmin } = require("../middlewares/auth");

// ---------------------------------------------------------------
// GET /analytics/admin -> platform-wide numbers for the admin dashboard
// Uses data from: user, equipment, bookings and payments collections
// ---------------------------------------------------------------
router.get("/admin", verifyToken, verifyAdmin, async (req, res) => {
  try {
    const db = getDB();

    // Run all the simple counts at the same time (faster than one by one)
    const [totalUsers, totalEquipment, totalBookings, pendingApprovals, completedRentals] =
      await Promise.all([
        db.collection("user").countDocuments(),
        db.collection("equipment").countDocuments(),
        db.collection("bookings").countDocuments(),
        db.collection("equipment").countDocuments({ status: "pending" }),
        db.collection("bookings").countDocuments({ bookingStatus: "completed" }),
      ]);

    // Total revenue = sum of all payment amounts
    const revenue = await db
      .collection("payments")
      .aggregate([{ $group: { _id: null, total: { $sum: "$amount" } } }])
      .toArray();

    // Monthly booking statistics (only paid bookings count as real bookings)
    const monthly = await db
      .collection("bookings")
      .aggregate([
        { $match: { paymentStatus: "paid" } },
        {
          $group: {
            _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } },
            bookings: { $sum: 1 },
          },
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } },
        { $project: { _id: 0, year: "$_id.year", month: "$_id.month", bookings: 1 } },
      ])
      .toArray();

    res.send({
      totalUsers,
      totalEquipment,
      totalBookings,
      pendingApprovals,
      completedRentals,
      totalRevenue: revenue[0]?.total || 0,
      monthly,
    });
  } catch (error) {
    res.status(500).send({ message: "Failed to load admin analytics" });
  }
});

// ---------------------------------------------------------------
// GET /analytics/owner -> the logged-in owner's own business numbers
// ---------------------------------------------------------------
router.get("/owner", verifyToken, verifyOwner, async (req, res) => {
  try {
    const db = getDB();
    const email = req.user.email;

    const [totalEquipment, completedRentals] = await Promise.all([
      db.collection("equipment").countDocuments({ ownerEmail: email }),
      db.collection("bookings").countDocuments({ ownerEmail: email, bookingStatus: "completed" }),
    ]);

    // Total earnings from this owner's payments
    const earnings = await db
      .collection("payments")
      .aggregate([
        { $match: { ownerEmail: email } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ])
      .toArray();

    // Monthly earnings grouped by the payment date
    const monthly = await db
      .collection("payments")
      .aggregate([
        { $match: { ownerEmail: email } },
        {
          $group: {
            _id: { year: { $year: "$paidAt" }, month: { $month: "$paidAt" } },
            earnings: { $sum: "$amount" },
          },
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } },
        { $project: { _id: 0, year: "$_id.year", month: "$_id.month", earnings: 1 } },
      ])
      .toArray();

    res.send({
      totalEquipment,
      completedRentals,
      totalEarnings: earnings[0]?.total || 0,
      monthly,
    });
  } catch (error) {
    res.status(500).send({ message: "Failed to load owner analytics" });
  }
});

module.exports = router;