
const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const {
  getMatchMessages,
  sendMatchMessage
} = require("../controllers/chatController");

router.get(
  "/:matchId/messages",
  authMiddleware,
  getMatchMessages
);

router.post(
  "/:matchId/messages",
  authMiddleware,
  sendMatchMessage
);

module.exports = router;
