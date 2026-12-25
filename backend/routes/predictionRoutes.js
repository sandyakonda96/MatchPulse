
const express = require("express");
const router = express.Router();

const {
  createPrediction,
  getMyPredictions,
  getPredictionResults,
  getLeaderboard
} = require("../controllers/predictionController");

const authMiddleware = require("../middleware/authMiddleware");

// Submit a prediction
router.post("/", authMiddleware, createPrediction);

// Get logged-in user's predictions
router.get("/my", authMiddleware, getMyPredictions);

// Get logged-in user's prediction statistics
router.get("/results", authMiddleware, getPredictionResults);

// Get global leaderboard
router.get("/leaderboard", authMiddleware, getLeaderboard);

module.exports = router;
