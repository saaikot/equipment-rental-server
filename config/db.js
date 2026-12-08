// config/db.js
const { MongoClient, ServerApiVersion } = require("mongodb");

// We keep the database object here so we connect only once and reuse it.
// This is important on Vercel (serverless), where the function can run many times.
let db;

async function connectDB() {
  // If already connected, return the existing connection
  if (db) return db;

  // Create a MongoDB client using the URI from the .env file (credentials stay secret)
  const client = new MongoClient(process.env.MONGODB_URI, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: false,
      deprecationErrors: true,
    },
  });

  await client.connect();
  db = client.db(process.env.DB_NAME);

  // Unique index: one user cannot favorite the same equipment twice
  await db
    .collection("favorites")
    .createIndex({ userEmail: 1, equipmentId: 1 }, { unique: true });

  // Unique index: one Stripe session can create only one payment record
  // (this prevents duplicate payments if the success page is refreshed)
  await db.collection("payments").createIndex({ sessionId: 1 }, { unique: true });

  console.log("MongoDB connected to database:", db.databaseName);
  return db;
}

// Other files use this function to get the connected database
const getDB = () => db;

module.exports = { connectDB, getDB };