
const express = require("express");
const router = express.Router();

const {
  signup,
  login,
  getProfile,
  updateProfile,
  changePassword,
  getAllUsers,
  updateUserRole,
  deleteUser
} = require("../controllers/authController");

const authMiddleware = require("../middleware/authMiddleware");
const requireAdmin = authMiddleware.requireAdmin;

// Public routes
router.post("/signup", signup);
router.post("/login", login);

// Logged-in user routes
router.get("/profile", authMiddleware, getProfile);
router.put("/profile", authMiddleware, updateProfile);
router.put("/change-password", authMiddleware, changePassword);

// Admin-only user management routes
router.get("/users", authMiddleware, requireAdmin, getAllUsers);
router.put("/users/:id/role", authMiddleware, requireAdmin, updateUserRole);
router.delete("/users/:id", authMiddleware, requireAdmin, deleteUser);

module.exports = router;
