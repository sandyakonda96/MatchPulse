
const express = require("express");
const router = express.Router();

const { askMatch } = require("../controllers/aiController");
const authMiddleware = require("../middleware/authMiddleware");

// Ask the Match API
router.post("/ask", authMiddleware, askMatch);

module.exports = router;
