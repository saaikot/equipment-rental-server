// routes/payments.routes.js
const router = require("express").Router();
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const stripe = require("../config/stripe");
const { verifyToken } = require("../middlewares/auth");

// ---------------------------------------------------------------
// POST /payments/confirm (logged-in user)
// Called by the client's success page with the Stripe session id.
// We ask STRIPE directly whether the payment is really paid, so a user
// cannot fake a payment by opening the success page manually.
// ---------------------------------------------------------------
router.post("/confirm", verifyToken, async (req, res) => {
  try {
    const db = getDB();
    const { sessionId } = req.body;
    if (!sessionId) return res.status(400).send({ message: "Session id is required" });

    // 1) Get the session from Stripe (source of truth)
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== "paid") {
      return res.status(400).send({ message: "Payment not completed" });
    }

    // 2) If this session was already saved, return it (page refresh must not duplicate)
    const existing = await db.collection("payments").findOne({ sessionId: session.id });
    if (existing) {
      if (existing.customerEmail !== req.decoded.email) {
        return res.status(403).send({ message: "Forbidden" });
      }
      return res.send({ ok: true, payment: existing });
    }

    // 3) Find the booking that this payment belongs to
    const booking = await db
      .collection("bookings")
      .findOne({ _id: new ObjectId(session.metadata.bookingId) });
    if (!booking) return res.status(404).send({ message: "Booking not found" });

    // 4) Only the customer who made the booking can confirm it
    if (booking.customerEmail !== req.decoded.email) {
      return res.status(403).send({ message: "Forbidden" });
    }

    // 5) Save the transaction first. The unique index on sessionId blocks duplicates
    //    even if two requests arrive at the same time.
    const payment = {
      bookingId: booking._id,
      sessionId: session.id,
      transactionId: session.payment_intent,
      amount: session.amount_total / 100, // back from cents to dollars
      currency: session.currency,
      customerEmail: booking.customerEmail,
      ownerEmail: booking.ownerEmail,
      equipmentName: booking.equipmentName,
      status: "paid",
      paidAt: new Date(),
    };

    try {
      await db.collection("payments").insertOne(payment);
    } catch (error) {
      if (error.code === 11000) {
        const saved = await db.collection("payments").findOne({ sessionId: session.id });
        return res.send({ ok: true, payment: saved });
      }
      throw error;
    }

    // 6) Mark the booking as paid and confirmed
    await db.collection("bookings").updateOne(
      { _id: booking._id },
      { $set: { paymentStatus: "paid", bookingStatus: "confirmed", paidAt: new Date() } }
    );

    res.send({ ok: true, payment });
  } catch (error) {
    console.error("Payment confirm error:", error.message);
    res.status(500).send({ message: "Failed to confirm payment" });
  }
});

module.exports = router;