// routes/admin.routes.js
// Every route here needs a valid token AND the admin role.
const router = require("express").Router();
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const { verifyToken, verifyAdmin } = require("../middlewares/auth");

// Apply both middlewares to every route in this file
router.use(verifyToken, verifyAdmin);

// BetterAuth may store user _id as an ObjectId or as a string (depends on version).
// This filter matches both, so role change works either way.
const userIdFilter = (id) => {
  const conditions = [{ _id: id }];
  if (ObjectId.isValid(id)) conditions.push({ _id: new ObjectId(id) });
  return { $or: conditions };
};

// ---------- USERS ----------

// GET /admin/users -> all registered users (name, email, role, registration date)
router.get("/users", async (req, res) => {
  try {
    const users = await getDB()
      .collection("user")
      .find({}, { projection: { name: 1, email: 1, image: 1, role: 1, createdAt: 1 } })
      .sort({ createdAt: -1 })
      .toArray();
    res.send(users);
  } catch (error) {
    res.status(500).send({ message: "Failed to load users" });
  }
});

// PATCH /admin/users/:id/role -> change a user's role
router.patch("/users/:id/role", async (req, res) => {
  try {
    const { role } = req.body;
    if (!["customer", "owner", "admin"].includes(role)) {
      return res.status(400).send({ message: "Invalid role" });
    }

    const filter = userIdFilter(req.params.id);
    const target = await getDB().collection("user").findOne(filter);
    if (!target) return res.status(404).send({ message: "User not found" });

    // Safety: an admin cannot change their own role (prevents locking yourself out)
    if (target.email === req.decoded.email) {
      return res.status(400).send({ message: "You cannot change your own role" });
    }

    const result = await getDB().collection("user").updateOne(filter, { $set: { role } });
    res.send(result);
  } catch (error) {
    res.status(500).send({ message: "Failed to change role" });
  }
});

// ---------- EQUIPMENT ----------

// GET /admin/equipment -> ALL equipment (pending, approved, rejected)
router.get("/equipment", async (req, res) => {
  try {
    const items = await getDB()
      .collection("equipment")
      .find()
      .sort({ createdAt: -1 })
      .toArray();
    res.send(items);
  } catch (error) {
    res.status(500).send({ message: "Failed to load equipment" });
  }
});

// PATCH /admin/equipment/:id/status -> approve or reject equipment
router.patch("/equipment/:id/status", async (req, res) => {
  try {
    const { status } = req.body;
    if (!["pending", "approved", "rejected"].includes(status)) {
      return res.status(400).send({ message: "Invalid status" });
    }
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).send({ message: "Invalid equipment id" });
    }
    const result = await getDB()
      .collection("equipment")
      .updateOne({ _id: new ObjectId(req.params.id) }, { $set: { status } });

    if (result.matchedCount === 0) {
      return res.status(404).send({ message: "Equipment not found" });
    }
    res.send(result);
  } catch (error) {
    res.status(500).send({ message: "Failed to update status" });
  }
});

// Admin update/delete of equipment reuses PATCH /equipment/:id and DELETE /equipment/:id
// (those routes already allow the admin role).

// ---------- RENTALS ----------

// GET /admin/bookings -> all rental records (customer, owner, equipment, duration, amount, status)
router.get("/bookings", async (req, res) => {
  try {
    const bookings = await getDB()
      .collection("bookings")
      .find()
      .sort({ createdAt: -1 })
      .toArray();
    res.send(bookings);
  } catch (error) {
    res.status(500).send({ message: "Failed to load bookings" });
  }
});

module.exports = router;