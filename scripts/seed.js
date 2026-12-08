// scripts/seed.js
// Run once with: node scripts/seed.js
// It inserts sample equipment and reviews so the website is not empty while developing.
require("dotenv").config({ override: true });
const { MongoClient } = require("mongodb");

// Replace these image URLs with your own (Unsplash or imgbb links) later.
const img = (text) => `https://placehold.co/600x400?text=${encodeURIComponent(text)}`;

// Helper to build one equipment document
const makeEquipment = (name, category, price, rentalType, location, qty, brand, model, condition) => ({
  name,
  description: `${name} in ${condition.toLowerCase()} condition, ready for rent. Well maintained and tested before every rental.`,
  category,
  location,
  rentalPrice: price,
  rentalType,
  availableQuantity: qty,
  condition,
  brand,
  model,
  image: img(name),
  terms: "Valid ID required. Equipment must be returned in the same condition. Late return fee applies.",
  status: "approved", // approved so it shows on the public pages
  ownerEmail: "owner@test.com",
  ownerName: "Test Owner",
  ownerImage: "",
  createdAt: new Date(),
});

const equipment = [
  makeEquipment("Excavator 20T", "Construction Equipment", 250, "Daily", "Dhaka", 3, "Caterpillar", "320D", "Excellent"),
  makeEquipment("Concrete Mixer", "Construction Equipment", 60, "Daily", "Chattogram", 5, "Ajax", "CM-900", "Good"),
  makeEquipment("DSLR Camera Kit", "Photography Equipment", 45, "Daily", "Dhaka", 4, "Canon", "EOS 90D", "Excellent"),
  makeEquipment("Studio Lighting Set", "Photography Equipment", 120, "Weekly", "Sylhet", 2, "Godox", "SL-60W", "Good"),
  makeEquipment("Pickup Truck", "Vehicles & Transportation", 90, "Daily", "Dhaka", 2, "Toyota", "Hilux", "Good"),
  makeEquipment("Mini Tractor", "Agriculture Equipment", 800, "Monthly", "Rajshahi", 2, "Mahindra", "JIVO 245", "Excellent"),
  makeEquipment("Gaming Laptop", "Electronics", 35, "Daily", "Khulna", 6, "ASUS", "ROG G15", "Excellent"),
  makeEquipment("PA Sound System", "Event Equipment", 150, "Daily", "Dhaka", 3, "JBL", "EON615", "Good"),
  makeEquipment("Event Tent 10x10", "Event Equipment", 200, "Weekly", "Cumilla", 0, "Coleman", "Pro-10", "Good"), // quantity 0 -> tests "unavailable"
];

const reviews = [
  { name: "Rahim Uddin", image: "", rating: 5, comment: "Booking was quick and the excavator arrived on time." },
  { name: "Nusrat Jahan", image: "", rating: 4, comment: "Camera kit was in great shape. Smooth payment process." },
  { name: "Tanvir Ahmed", image: "", rating: 5, comment: "Very helpful owner and fair rental price." },
  { name: "Sadia Islam", image: "", rating: 4, comment: "Easy to find what I needed with the filters." },
  { name: "Imran Hossain", image: "", rating: 5, comment: "Great platform for renting event equipment." },
].map((r) => ({ ...r, createdAt: new Date() }));

async function seed() {
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const db = client.db(process.env.DB_NAME);

  // Clear old sample data first so running the script twice does not duplicate it
  await db.collection("equipment").deleteMany({ ownerEmail: "owner@test.com" });
  await db.collection("reviews").deleteMany({});

    console.log("Seeding database:", db.databaseName); // shows which database we are writing to

  await db.collection("equipment").deleteMany({ ownerEmail: "owner@test.com" });
  await db.collection("reviews").deleteMany({});

  await db.collection("equipment").insertMany(equipment);
  await db.collection("reviews").insertMany(reviews);

  console.log(`Inserted ${equipment.length} equipment and ${reviews.length} reviews`);
  await client.close();
}

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});