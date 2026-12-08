// routes/bookings.routes.js
const router = require("express").Router();
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const stripe = require("../config/stripe");
const calcAmount = require("../utils/calcAmount");
const { verifyToken, verifyCustomer, verifyOwner } = require("../middlewares/auth");

// ---------------------------------------------------------------
// POST /bookings/checkout (CUSTOMER)
// 1) validate the request  2) check availability  3) calculate the amount
// 4) save the booking as "unpaid"  5) create a Stripe Checkout session
// The client then redirects the user to the returned Stripe URL.
// ---------------------------------------------------------------
router.post("/checkout", verifyToken, verifyCustomer, async (req, res) => {
  try {
    const db = getDB();
    const { equipmentId, startDate, endDate, quantity, phone, address, notes } = req.body;

    // --- 1) Validate input ---
    if (!ObjectId.isValid(equipmentId)) {
      return res.status(400).send({ message: "Invalid equipment id" });
    }
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      return res.status(400).send({ message: "Quantity must be at least 1" });
    }
    if (!phone || !address) {
      return res.status(400).send({ message: "Phone and delivery address are required" });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (isNaN(start) || isNaN(end) || end < start || start < today) {
      return res.status(400).send({ message: "Invalid rental dates" });
    }

    // Only approved equipment can be booked
    const equipment = await db
      .collection("equipment")
      .findOne({ _id: new ObjectId(equipmentId), status: "approved" });
    if (!equipment) {
      return res.status(404).send({ message: "Equipment not found" });
    }

    // --- 2) Availability check ---
    // Count units already booked (and paid) in an overlapping date range.
    // Two ranges overlap when: existingStart <= newEnd AND existingEnd >= newStart
    const booked = await db
      .collection("bookings")
      .aggregate([
        {
          $match: {
            equipmentId: equipment._id,
            paymentStatus: "paid",
            bookingStatus: "confirmed",
            startDate: { $lte: end },
            endDate: { $gte: start },
          },
        },
        { $group: { _id: null, qty: { $sum: "$quantity" } } },
      ])
      .toArray();

    const freeUnits = equipment.availableQuantity - (booked[0]?.qty || 0);
    if (qty > freeUnits) {
      return res
        .status(409)
        .send({ message: `Only ${Math.max(freeUnits, 0)} unit(s) available for these dates` });
    }

    // --- 3) Calculate the amount on the SERVER (never trust the client's number) ---
    const { total } = calcAmount({
      rentalType: equipment.rentalType,
      rentalPrice: equipment.rentalPrice,
      startDate: start,
      endDate: end,
      quantity: qty,
    });

    // Stripe does not accept charges under 50 cents
    if (total < 0.5) {
      return res.status(400).send({ message: "Total amount is too low" });
    }

    // --- 4) Save the booking (unpaid until Stripe confirms the payment) ---
    const booking = await db.collection("bookings").insertOne({
      equipmentId: equipment._id,
      equipmentName: equipment.name,
      equipmentImage: equipment.image,
      customerEmail: req.user.email,
      customerName: req.user.name,
      customerImage: req.user.image || "",
      ownerEmail: equipment.ownerEmail,
      ownerName: equipment.ownerName,
      startDate: start,
      endDate: end,
      quantity: qty,
      phone,
      address,
      notes: notes || "",
      totalAmount: total,
      paymentStatus: "unpaid",
      bookingStatus: "pending",
      createdAt: new Date(),
    });

    // --- 5) Create the Stripe Checkout session ---
    let session;
    try {
      session = await stripe.checkout.sessions.create({
        mode: "payment",
        customer_email: req.user.email,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "usd",
              unit_amount: Math.round(total * 100), // Stripe uses cents
              product_data: {
                name: equipment.name,
                images: equipment.image?.startsWith("https") ? [equipment.image] : [],
              },
            },
          },
        ],
        // We store the booking id so we can find the booking after payment
        metadata: { bookingId: String(booking.insertedId) },
        success_url: `${process.env.CLIENT_URL}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.CLIENT_URL}/payment/cancel`,
      });
    } catch (stripeError) {
      // Stripe failed, so remove the unpaid booking we just created (no junk data)
      await db.collection("bookings").deleteOne({ _id: booking.insertedId });
      throw stripeError;
    }

    res.send({ url: session.url, bookingId: booking.insertedId });
  } catch (error) {
    console.error("Checkout error:", error.message);
    res.status(500).send({ message: "Failed to start checkout" });
  }
});

// ---------------------------------------------------------------
// GET /bookings/my (CUSTOMER) -> My Rentals table, with pagination
// ---------------------------------------------------------------
router.get("/my", verifyToken, verifyCustomer, async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 10, 50);
    const query = { customerEmail: req.user.email };

    const collection = getDB().collection("bookings");
    const total = await collection.countDocuments(query);
    const items = await collection
      .find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray();

    res.send({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).send({ message: "Failed to load your rentals" });
  }
});

// ---------------------------------------------------------------
// GET /bookings/owner (OWNER) -> rentals of the owner's equipment (paid only)
// ---------------------------------------------------------------
router.get("/owner", verifyToken, verifyOwner, async (req, res) => {
  try {
    const items = await getDB()
      .collection("bookings")
      .find({ ownerEmail: req.user.email, paymentStatus: "paid" })
      .sort({ createdAt: -1 })
      .toArray();
    res.send(items);
  } catch (error) {
    res.status(500).send({ message: "Failed to load rentals" });
  }
});

module.exports = router;