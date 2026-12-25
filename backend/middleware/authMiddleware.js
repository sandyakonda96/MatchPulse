
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

// Verify login token
const authMiddleware = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please login."
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    req.user = decoded;

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token."
    });
  }
};

// Allow only admin users
const requireAdmin = async (req, res, next) => {
  try {
    const userId = req.user?.id || req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Invalid user authentication."
      });
    }

    const result = await pool.query(
      "SELECT role FROM users WHERE id = $1",
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "User not found."
      });
    }

    const role = String(result.rows[0].role || "").toLowerCase();

    if (role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Access denied. Admin permission required."
      });
    }

    next();
  } catch (error) {
    console.error("Admin Authorization Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify admin permissions."
    });
  }
};

module.exports = authMiddleware;
module.exports.requireAdmin = requireAdmin;
