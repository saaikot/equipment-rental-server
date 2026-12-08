// routes/users.routes.js
const router = require("express").Router();
const { getDB } = require("../config/db");
const { verifyToken } = require("../middlewares/auth");

// GET /users/me (any logged-in user) -> profile data for the Profile page
router.get("/me", verifyToken, async (req, res) => {
  try {
    const user = await getDB().collection("user").findOne({ email: req.decoded.email });
    if (!user) return res.status(404).send({ message: "User not found" });
    res.send(user);
  } catch (error) {
    res.status(500).send({ message: "Failed to load profile" });
  }
});

// PATCH /users/me (any logged-in user) -> update own profile
// Only these four fields are allowed. Role and email can NEVER be changed here.
router.patch("/me", verifyToken, async (req, res) => {
  try {
    const { name, image, phone, address } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (image !== undefined) updates.image = image;
    if (phone !== undefined) updates.phone = phone;
    if (address !== undefined) updates.address = address;

    const result = await getDB()
      .collection("user")
      .updateOne({ email: req.decoded.email }, { $set: updates });

    if (result.matchedCount === 0) {
      return res.status(404).send({ message: "User not found" });
    }
    res.send(result);
  } catch (error) {
    res.status(500).send({ message: "Failed to update profile" });
  }
});

module.exports = router;