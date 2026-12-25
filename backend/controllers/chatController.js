
const pool = require("../config/db");
const { checkChatMessage } = require("../utils/chatModeration");
const { askMatch } = require("./aiController");

const userMessageLimits = new Map();

// Maximum 5 messages per 10 seconds per user
const checkRateLimit = (userId) => {
  const now = Date.now();
  const windowMs = 10000;
  const maxMessages = 5;

  const previousMessages = userMessageLimits.get(userId) || [];

  const recentMessages = previousMessages.filter(
    (timestamp) => now - timestamp < windowMs
  );

  if (recentMessages.length >= maxMessages) {
    userMessageLimits.set(userId, recentMessages);

    return {
      allowed: false,
      retryAfter: Math.max(
        1,
        Math.ceil(
          (windowMs - (now - recentMessages[0])) / 1000
        )
      )
    };
  }

  recentMessages.push(now);
  userMessageLimits.set(userId, recentMessages);

  return {
    allowed: true,
    retryAfter: 0
  };
};

// Generate AI reply using the SELECTED match ID
const generateAIReply = async (question, matchId) => {
  let responseData = null;
  let statusCode = 200;

  const fakeResponse = {
    status(code) {
      statusCode = code;
      return this;
    },

    json(data) {
      responseData = data;
      return this;
    }
  };

  await askMatch(
    {
      body: {
        question,
        matchId
      }
    },
    fakeResponse
  );

  if (
    statusCode !== 200 ||
    !responseData ||
    !responseData.answer
  ) {
    throw new Error(
      responseData?.message ||
      "AI could not generate a response."
    );
  }

  return responseData.answer;
};

// GET MATCH CHAT HISTORY
const getMatchMessages = async (req, res) => {
  try {
    const matchId = Number(req.params.matchId);

    if (!Number.isInteger(matchId) || matchId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid match ID."
      });
    }

    const matchResult = await pool.query(
      "SELECT id FROM matches WHERE id = $1",
      [matchId]
    );

    if (!matchResult.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Match not found."
      });
    }

    const result = await pool.query(
      `SELECT
         id,
         match_id,
         user_id,
         user_name,
         message,
         created_at
       FROM fan_messages
       WHERE match_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [matchId]
    );

    return res.status(200).json({
      success: true,
      messages: result.rows.reverse()
    });

  } catch (error) {
    console.error("Get Match Messages Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load chat messages."
    });
  }
};

// SEND MATCH CHAT MESSAGE
const sendMatchMessage = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?.userId;
    const matchId = Number(req.params.matchId);
    const cleanMessage = String(
      req.body?.message || ""
    ).trim();

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required."
      });
    }

    if (!Number.isInteger(matchId) || matchId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid match ID."
      });
    }

    if (!cleanMessage) {
      return res.status(400).json({
        success: false,
        message: "Please enter a message."
      });
    }

    if (cleanMessage.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Message cannot exceed 500 characters."
      });
    }

    // VERIFY SELECTED MATCH
    const matchResult = await pool.query(
      `SELECT id, team1, team2, status
       FROM matches
       WHERE id = $1`,
      [matchId]
    );

    if (!matchResult.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Match not found."
      });
    }

    // CONTENT MODERATION
    const moderation = checkChatMessage(cleanMessage);

    if (!moderation.allowed) {
      return res.status(422).json({
        success: false,
        message: moderation.reason,
        code: "CONTENT_REJECTED"
      });
    }

    // RATE LIMIT
    const rateLimit = checkRateLimit(userId);

    if (!rateLimit.allowed) {
      res.set(
        "Retry-After",
        String(rateLimit.retryAfter)
      );

      return res.status(429).json({
        success: false,
        message: "Maximum 5 messages are allowed in 10 seconds.",
        retryAfter: rateLimit.retryAfter
      });
    }

    // GET USER
    const userResult = await pool.query(
      "SELECT id, name FROM users WHERE id = $1",
      [userId]
    );

    if (!userResult.rows.length) {
      return res.status(401).json({
        success: false,
        message: "User not found."
      });
    }

    const userName = userResult.rows[0].name;

    // SAVE USER MESSAGE
    const result = await pool.query(
      `INSERT INTO fan_messages
       (match_id, user_id, user_name, message)
       VALUES ($1, $2, $3, $4)
       RETURNING
         id,
         match_id,
         user_id,
         user_name,
         message,
         created_at`,
      [matchId, userId, userName, cleanMessage]
    );

    const savedMessage = result.rows[0];
    const io = req.app.get("io");

    // BROADCAST USER MESSAGE TO SELECTED MATCH ROOM
    if (io) {
      io.to(`match_${matchId}`).emit(
        "chat:new-message",
        savedMessage
      );
    }

    // SEND USER RESPONSE
    res.status(201).json({
      success: true,
      message: "Chat message sent successfully.",
      data: savedMessage
    });

    // GENERATE AI REPLY FOR THE SAME SELECTED MATCH
    try {
      const aiAnswer = await generateAIReply(
        cleanMessage,
        matchId
      );

      const aiResult = await pool.query(
        `INSERT INTO fan_messages
         (match_id, user_id, user_name, message)
         VALUES ($1, NULL, $2, $3)
         RETURNING
           id,
           match_id,
           user_id,
           user_name,
           message,
           created_at`,
        [
          matchId,
          "MatchPulse AI",
          aiAnswer
        ]
      );

      const aiMessage = aiResult.rows[0];

      // BROADCAST AI REPLY ONLY TO THAT MATCH ROOM
      if (io) {
        io.to(`match_${matchId}`).emit(
          "chat:new-message",
          aiMessage
        );
      }

      console.log(
        `AI reply generated for match ${matchId}`
      );

    } catch (aiError) {
      console.error(
        "Fan Chat AI Error:",
        aiError.message
      );
    }

  } catch (error) {
    console.error(
      "Send Match Message Error:",
      error
    );

    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: "Unable to send chat message."
      });
    }
  }
};

module.exports = {
  getMatchMessages,
  sendMatchMessage
};
