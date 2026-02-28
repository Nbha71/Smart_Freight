const jwt = require("jsonwebtoken");

const signToken = (userId) => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not set");
  }

  return jwt.sign({ userId }, secret, { expiresIn: "7d" });
};

module.exports = { signToken };
