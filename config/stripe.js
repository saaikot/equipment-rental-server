// config/stripe.js
// Create one Stripe client and reuse it everywhere.
// The secret key stays in .env, never in the code.
const Stripe = require("stripe");

module.exports = new Stripe(process.env.STRIPE_SECRET_KEY);