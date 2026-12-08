// routes/equipment.routes.js
const router = require("express").Router();
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const escapeRegex = require("../utils/escapeRegex");
const {
  verifyToken,
  verifyOwner,
  verifyOwnerOrAdmin,
} = require("../middlewares/auth");

// Fields an owner is allowed to send when creating or updating equipment.
// Anything else in req.body (like status or ownerEmail) is ignored for safety.
const EDITABLE_FIELDS = [
  "name", "description", "category", "location", "rentalPrice", "rentalType",
  "availableQuantity", "condition", "brand", "model", "image", "terms",
];

// Pick only the allowed fields and convert number fields to numbers
const pickEditable = (body) => {
  const data = {};
  EDITABLE_FIELDS.forEach((field) => {
    if (body[field] !== undefined) data[field] = body[field];
  });
  if (data.rentalPrice !== undefined) data.rentalPrice = Number(data.rentalPrice);
  if (data.availableQuantity !== undefined) {
    data.availableQuantity = Number(data.availableQuantity);
  }
  return data;
};

// ---------------------------------------------------------------
// GET /equipment  (PUBLIC)  -> Challenge 1: server-side search, filter, sort
// Example: /equipment?search=camera&category=Photography Equipment&sort=price_asc&page=1
// ---------------------------------------------------------------
router.get("/", async (req, res) => {
  try {
    const { search, category, rentalType, minPrice, maxPrice, availability, sort } = req.query;

    // Pagination values (default: page 1, 9 items per page, max 50)
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 9, 50);

    // Only approved equipment is visible to the public
    const query = { status: "approved" };

    // Search by name, location or category (case-insensitive)
    if (search) {
      const regex = new RegExp(escapeRegex(search), "i");
      query.$or = [{ name: regex }, { location: regex }, { category: regex }];
    }

    // Exact match filters
    if (category) query.category = category;
    if (rentalType) query.rentalType = rentalType;

    // Price range filter
    if (minPrice || maxPrice) {
      query.rentalPrice = {};
      if (minPrice) query.rentalPrice.$gte = Number(minPrice);
      if (maxPrice) query.rentalPrice.$lte = Number(maxPrice);
    }

    // Availability filter
    if (availability === "available") query.availableQuantity = { $gt: 0 };
    if (availability === "unavailable") query.availableQuantity = { $lte: 0 };

    // Sorting options
    const sortOptions = {
      price_asc: { rentalPrice: 1 },
      price_desc: { rentalPrice: -1 },
      newest: { createdAt: -1 },
    };

    const collection = getDB().collection("equipment");
    const total = await collection.countDocuments(query);
    const items = await collection
      .find(query)
      .sort(sortOptions[sort] || { createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray();

    res.send({ items, total, page, pages: Math.ceil(total / limit) });
  } catch (error) {
    res.status(500).send({ message: "Failed to load equipment" });
  }
});

// ---------------------------------------------------------------
// GET /equipment/featured  (PUBLIC) -> 6 approved items for the home page
// IMPORTANT: keep this above "/:id", otherwise "featured" is treated as an id.
// ---------------------------------------------------------------
router.get("/featured", async (req, res) => {
  try {
    const items = await getDB()
      .collection("equipment")
      .find({ status: "approved" })
      .sort({ createdAt: -1 })
      .limit(6) // MongoDB limit, as required by the assignment
      .toArray();
    res.send(items);
  } catch (error) {
    res.status(500).send({ message: "Failed to load featured equipment" });
  }
});

// ---------------------------------------------------------------
// GET /equipment/mine  (OWNER) -> equipment added by the logged-in owner
// ---------------------------------------------------------------
router.get("/mine", verifyToken, verifyOwner, async (req, res) => {
  try {
    const items = await getDB()
      .collection("equipment")
      .find({ ownerEmail: req.user.email })
      .sort({ createdAt: -1 })
      .toArray();
    res.send(items);
  } catch (error) {
    res.status(500).send({ message: "Failed to load your equipment" });
  }
});

// ---------------------------------------------------------------
// GET /equipment/:id  (any logged-in user) -> details page
// ---------------------------------------------------------------
router.get("/:id", verifyToken, async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).send({ message: "Invalid equipment id" });
    }
    const item = await getDB()
      .collection("equipment")
      .findOne({ _id: new ObjectId(req.params.id) });

    if (!item) return res.status(404).send({ message: "Equipment not found" });
    res.send(item);
  } catch (error) {
    res.status(500).send({ message: "Failed to load equipment details" });
  }
});

// ---------------------------------------------------------------
// POST /equipment  (OWNER) -> add new equipment
// ---------------------------------------------------------------
router.post("/", verifyToken, verifyOwner, async (req, res) => {
  try {
    const doc = {
      ...pickEditable(req.body),
      status: "pending", // always pending until an admin approves it
      ownerEmail: req.user.email, // owner info comes from the database, not from the client
      ownerName: req.user.name,
      ownerImage: req.user.image || "",
      createdAt: new Date(), // real Date object (needed for sorting and analytics)
    };
    const result = await getDB().collection("equipment").insertOne(doc);
    res.send(result);
  } catch (error) {
    res.status(500).send({ message: "Failed to add equipment" });
  }
});

// ---------------------------------------------------------------
// PATCH /equipment/:id  (OWNER own item, or ADMIN any item) -> update
// ---------------------------------------------------------------
router.patch("/:id", verifyToken, verifyOwnerOrAdmin, async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).send({ message: "Invalid equipment id" });
    }
    const filter = { _id: new ObjectId(req.params.id) };

    // An owner can only update their own equipment
    if (req.user.role === "owner") filter.ownerEmail = req.user.email;

    const result = await getDB()
      .collection("equipment")
      .updateOne(filter, { $set: pickEditable(req.body) });

    if (result.matchedCount === 0) {
      return res.status(404).send({ message: "Equipment not found or not yours" });
    }
    res.send(result);
  } catch (error) {
    res.status(500).send({ message: "Failed to update equipment" });
  }
});

// ---------------------------------------------------------------
// DELETE /equipment/:id  (OWNER own item, or ADMIN any item)
// ---------------------------------------------------------------
router.delete("/:id", verifyToken, verifyOwnerOrAdmin, async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).send({ message: "Invalid equipment id" });
    }
    const filter = { _id: new ObjectId(req.params.id) };
    if (req.user.role === "owner") filter.ownerEmail = req.user.email;

    const result = await getDB().collection("equipment").deleteOne(filter);
    if (result.deletedCount === 0) {
      return res.status(404).send({ message: "Equipment not found or not yours" });
    }
    res.send(result);
  } catch (error) {
    res.status(500).send({ message: "Failed to delete equipment" });
  }
});

module.exports = router;