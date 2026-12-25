
const express = require("express");
const router = express.Router();

const {
  createMatch,
  getAllMatches,
  getMatchById,
  updateMatch,
  deleteMatch,
  updateMatchScore
} = require("../controllers/matchController");

const authMiddleware = require("../middleware/authMiddleware");
const requireAdmin = authMiddleware.requireAdmin;

router.post("/", authMiddleware, requireAdmin, createMatch);

router.get("/", authMiddleware, getAllMatches);
router.get("/:id", authMiddleware, getMatchById);

router.put("/:id", authMiddleware, requireAdmin, updateMatch);
router.delete("/:id", authMiddleware, requireAdmin, deleteMatch);

router.put("/:id/score", authMiddleware, requireAdmin, updateMatchScore);

module.exports = router;
