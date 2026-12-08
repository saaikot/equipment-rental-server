// index.js
require("dotenv").config({ override: true }); // .env always wins over system variables
const express = require("express");
const cors = require("cors");
const { connectDB } = require("./config/db");

const app = express();

// CORS: only our client website is allowed to call this API.
// If you see a CORS error after deploying, check CLIENT_URL (no trailing slash).
app.use(
  cors({
    origin: [process.env.CLIENT_URL, "http://localhost:3001"],
    credentials: true,
  })
);

// Parse JSON request bodies. This MUST come before all routes,
// otherwise req.body will be undefined.
app.use(express.json());


// Make sure the database is connected before any route runs
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error("DB connection error:", error);
    res.status(500).send({ message: "Database connection failed" });
  }
});

// Health check route: open it in the browser to see if the server is alive
app.get("/", (req, res) => {
  res.send("Equipment Rental API is running");
});

// Routes will be added here in the next steps
// app.use("/equipment", require("./routes/equipment.routes"));
// Equipment routes (public list, featured, details, owner CRUD)
app.use("/equipment", require("./routes/equipment.routes"));
// Home page reviews and customer favorites
app.use("/reviews", require("./routes/reviews.routes"));
app.use("/favorites", require("./routes/favorites.routes"));
// Booking checkout and payment confirmation
app.use("/bookings", require("./routes/bookings.routes"));
app.use("/payments", require("./routes/payments.routes"));
// Profile, admin management and dashboard analytics
app.use("/users", require("./routes/users.routes"));
app.use("/admin", require("./routes/admin.routes"));
app.use("/analytics", require("./routes/analytics.routes"));


// 404 handler for any route that does not exist
app.use((req, res) => {
  res.status(404).send({ message: "Route not found" });
});

// Start the server only when running locally (not when imported by Vercel)
if (require.main === module) {
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`Server running on port ${port}`));
}

// Export the app so Vercel can use it
module.exports = app;