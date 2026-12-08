// middlewares/auth.js
const jwt = require("jsonwebtoken");
const { getDB } = require("../config/db");

// 1) verifyToken
// Reads the "Authorization: Bearer <token>" header, checks the token with our
// secret, and saves the decoded data (email, id) in req.decoded.
const verifyToken = (req, res, next) => {
  const header = req.headers.authorization;

  // No header or wrong format -> not logged in
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).send({ message: "Unauthorized: token missing" });
  }

  const token = header.split(" ")[1];

  try {
    // Throws an error if the token is fake or expired
    req.decoded = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (error) {
    return res.status(401).send({ message: "Unauthorized: invalid or expired token" });
  }
};

// 2) verifyRole (helper that builds role middlewares)
// We read the role from the database, NOT from the token.
// So when an admin changes someone's role, it works immediately.
const verifyRole = (...allowedRoles) => {
  return async (req, res, next) => {
    try {
      const user = await getDB()
        .collection("user") // this collection is created by BetterAuth
        .findOne({ email: req.decoded.email });

      // User not found, or role is not allowed -> forbidden
      if (!user || !allowedRoles.includes(user.role)) {
        return res.status(403).send({ message: "Forbidden: access denied" });
      }

      // Save the user so route handlers can use req.user.name, req.user.role etc.
      req.user = user;
      next();
    } catch (error) {
      res.status(500).send({ message: "Role check failed" });
    }
  };
};

// 3) Ready-to-use role middlewares
const verifyCustomer = verifyRole("customer");
const verifyOwner = verifyRole("owner");
const verifyAdmin = verifyRole("admin");
const verifyOwnerOrAdmin = verifyRole("owner", "admin");

module.exports = {
  verifyToken,
  verifyCustomer,
  verifyOwner,
  verifyAdmin,
  verifyOwnerOrAdmin,
};