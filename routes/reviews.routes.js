// routes/reviews.routes.js
const router = require("express").Router();
const { getDB } = require("../config/db");

// GET /reviews (PUBLIC) -> latest reviews for the home page review section
router.get("/", async (req, res) => {
  try {
    const reviews = await getDB()
      .collection("reviews")
      .find()
      .sort({ createdAt: -1 })
      .limit(8)
      .toArray();
    res.send(reviews);
  } catch (error) {
    res.status(500).send({ message: "Failed to load reviews" });
  }
});

module.exports = router;