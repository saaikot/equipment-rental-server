// routes/favorites.routes.js
const router = require("express").Router();
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const { verifyToken, verifyCustomer } = require("../middlewares/auth");

// POST /favorites (CUSTOMER) -> save equipment to the customer's favorites
router.post("/", verifyToken, verifyCustomer, async (req, res) => {
  try {
    const { equipmentId } = req.body;
    if (!ObjectId.isValid(equipmentId)) {
      return res.status(400).send({ message: "Invalid equipment id" });
    }
    const result = await getDB().collection("favorites").insertOne({
      userEmail: req.user.email,
      equipmentId: new ObjectId(equipmentId),
      createdAt: new Date(),
    });
    res.send(result);
  } catch (error) {
    // Error code 11000 = duplicate key (our unique index on userEmail + equipmentId)
    if (error.code === 11000) {
      return res.status(409).send({ message: "Already in favorites" });
    }
    res.status(500).send({ message: "Failed to add favorite" });
  }
});

// GET /favorites (CUSTOMER) -> list favorites with full equipment details
router.get("/", verifyToken, verifyCustomer, async (req, res) => {
  try {
    const list = await getDB()
      .collection("favorites")
      .aggregate([
        { $match: { userEmail: req.user.email } },
        // Join with the equipment collection to get name, image, price...
        {
          $lookup: {
            from: "equipment",
            localField: "equipmentId",
            foreignField: "_id",
            as: "equipment",
          },
        },
        { $unwind: "$equipment" }, // turn the joined array into a single object
        { $sort: { createdAt: -1 } },
      ])
      .toArray();
    res.send(list);
  } catch (error) {
    res.status(500).send({ message: "Failed to load favorites" });
  }
});

// DELETE /favorites/:equipmentId (CUSTOMER) -> remove from favorites
router.delete("/:equipmentId", verifyToken, verifyCustomer, async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.equipmentId)) {
      return res.status(400).send({ message: "Invalid equipment id" });
    }
    const result = await getDB().collection("favorites").deleteOne({
      userEmail: req.user.email,
      equipmentId: new ObjectId(req.params.equipmentId),
    });
    res.send(result);
  } catch (error) {
    res.status(500).send({ message: "Failed to remove favorite" });
  }
});

module.exports = router;