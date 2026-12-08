// utils/escapeRegex.js
// Users can type special characters like ( or * in the search box.
// This function makes them safe so they cannot break (or attack) our regex search.
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = escapeRegex;