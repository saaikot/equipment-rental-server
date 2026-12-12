// scripts/seed.js
// Run with: node scripts/seed.js
// Inserts sample equipment (with photos) and reviews so the site is not empty while developing.
require("dotenv").config({ override: true });
const { MongoClient } = require("mongodb");

// Photo by keyword. "lock" keeps the same photo every time the page reloads.

const photo = (keywords, lock) => `https://picsum.photos/seed/${keywords.replace(/,/g, "-")}-${lock}/800/600`;

const OWNER = { ownerEmail: "owner@test.com", ownerName: "Test Owner", ownerImage: "" };
const TERMS = "Valid ID required. Equipment must be returned in the same condition. Late return fee applies.";

// Each row: [name, category, price, rentalType, location, quantity, brand, model, condition, photoKeywords]
const rows = [
  // Construction Equipment
  ["Excavator 20T", "Construction Equipment", 250, "Daily", "Dhaka", 3, "Caterpillar", "320D", "Excellent", "excavator"],
  ["Concrete Mixer", "Construction Equipment", 60, "Daily", "Chattogram", 5, "Ajax", "CM-900", "Good", "concrete,mixer"],
  ["Mini Bulldozer", "Construction Equipment", 320, "Daily", "Gazipur", 2, "Komatsu", "D20", "Good", "bulldozer"],
  // Photography Equipment
  ["DSLR Camera Kit", "Photography Equipment", 45, "Daily", "Dhaka", 4, "Canon", "EOS 90D", "Excellent", "camera,dslr"],
  ["Studio Lighting Set", "Photography Equipment", 120, "Weekly", "Sylhet", 2, "Godox", "SL-60W", "Good", "studio,lighting"],
  ["Drone with 4K Camera", "Photography Equipment", 70, "Daily", "Dhaka", 3, "DJI", "Mavic Air 2", "Excellent", "drone"],
  // Vehicles & Transportation
  ["Pickup Truck", "Vehicles & Transportation", 90, "Daily", "Dhaka", 2, "Toyota", "Hilux", "Good", "pickup,truck"],
  ["Cargo Van", "Vehicles & Transportation", 75, "Daily", "Chattogram", 3, "Toyota", "HiAce", "Good", "cargo,van"],
  ["Electric Scooter", "Vehicles & Transportation", 15, "Daily", "Khulna", 8, "Xiaomi", "Pro 2", "Excellent", "electric,scooter"],
  // Agriculture Equipment
  ["Mini Tractor", "Agriculture Equipment", 800, "Monthly", "Rajshahi", 2, "Mahindra", "JIVO 245", "Excellent", "tractor"],
  ["Power Tiller", "Agriculture Equipment", 450, "Monthly", "Mymensingh", 4, "Kubota", "PT-70", "Good", "tiller,farm"],
  ["Rice Harvester", "Agriculture Equipment", 180, "Weekly", "Bogura", 2, "Yanmar", "AW70", "Good", "harvester,farm"],
  // Electronics
  ["Gaming Laptop", "Electronics", 35, "Daily", "Khulna", 6, "ASUS", "ROG G15", "Excellent", "gaming,laptop"],
  ["4K Projector", "Electronics", 40, "Daily", "Dhaka", 3, "Epson", "EH-TW7000", "Excellent", "projector"],
  ["Portable Generator", "Electronics", 55, "Daily", "Cumilla", 4, "Honda", "EU22i", "Good", "generator"],
  // Event Equipment
  ["PA Sound System", "Event Equipment", 150, "Daily", "Dhaka", 3, "JBL", "EON615", "Good", "speaker,sound"],
  ["Event Tent 10x10", "Event Equipment", 200, "Weekly", "Cumilla", 0, "Coleman", "Pro-10", "Good", "event,tent"], // quantity 0 -> shows "Unavailable"
  ["Stage Lighting Rig", "Event Equipment", 220, "Weekly", "Sylhet", 2, "Chauvet", "Rogue R2", "Excellent", "stage,lighting"],
];

const equipment = rows.map((r, i) => {
  const [name, category, price, rentalType, location, qty, brand, model, condition, keywords] = r;
  return {
    name,
    description: `${name} (${brand} ${model}) in ${condition.toLowerCase()} condition, ready for rent in ${location}. Well maintained and tested before every rental.`,
    category,
    location,
    rentalPrice: price,
    rentalType,
    availableQuantity: qty,
    condition,
    brand,
    model,
    image: photo(keywords, i + 1),
    terms: TERMS,
    status: "approved", // approved so it shows on the public pages
    ...OWNER,
    // Spread the dates (one per day) so "Recently Added" and sorting show a real order
    createdAt: new Date(Date.now() - (rows.length - i) * 24 * 60 * 60 * 1000),
  };
});

// Profile pictures from pravatar (a free avatar service)
const reviews = [
  { name: "Rahim Uddin", image: "https://i.pravatar.cc/80?img=12", rating: 5, comment: "Booking was quick and the excavator arrived on time. Great experience." },
  { name: "Nusrat Jahan", image: "https://i.pravatar.cc/80?img=47", rating: 4, comment: "The camera kit was in great shape and the payment process was smooth." },
  { name: "Tanvir Ahmed", image: "https://i.pravatar.cc/80?img=33", rating: 5, comment: "Very helpful owner and a fair rental price. I will rent again." },
  { name: "Sadia Islam", image: "https://i.pravatar.cc/80?img=45", rating: 4, comment: "Easy to find exactly what I needed with the search and filters." },
  { name: "Imran Hossain", image: "https://i.pravatar.cc/80?img=15", rating: 5, comment: "Great platform for renting event equipment. Everything was on schedule." },
  { name: "Farzana Akter", image: "https://i.pravatar.cc/80?img=49", rating: 5, comment: "Saved a lot compared to buying. The whole process was simple and clear." },
].map((r, i) => ({ ...r, createdAt: new Date(Date.now() - i * 60 * 60 * 1000) }));

async function seed() {
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const db = client.db(process.env.DB_NAME);
  console.log("Seeding database:", db.databaseName);

  // Remove the old sample data first, so running the script twice never creates duplicates
  await db.collection("equipment").deleteMany({ ownerEmail: OWNER.ownerEmail });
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