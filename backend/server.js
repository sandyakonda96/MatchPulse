
const express = require("express");
const cors = require("cors");
const http = require("http");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");

require("dotenv").config();

const pool = require("./config/db");

// ROUTES
const authRoutes = require("./routes/authRoutes");
const matchRoutes = require("./routes/matchRoutes");
const aiRoutes = require("./routes/aiRoutes");
const predictionRoutes = require("./routes/predictionRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const chatRoutes = require("./routes/chatRoutes");

// MIDDLEWARE
const authMiddleware = require("./middleware/authMiddleware");

// SERVICES
const startMatchSimulator = require("./socket/matchSimulator");
const { askMatch } = require("./controllers/aiController");

const app = express();
const server = http.createServer(app);

// ===============================
// ALLOWED FRONTEND ORIGINS
// ===============================

const allowedOrigins = [
  "http://localhost:3000",
  "https://match-pulse-alpha.vercel.app"
];

// ===============================
// EXPRESS MIDDLEWARE
// ===============================

app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
  })
);

app.use(express.json());

// LOG ALL API REQUESTS
app.use((req, res, next) => {
  const startTime = Date.now();

  res.on("finish", () => {
    console.log(
      `[API] ${req.method} ${req.originalUrl} - ${res.statusCode} - ${Date.now() - startTime}ms`
    );
  });

  next();
});

// ===============================
// API ROUTES
// ===============================

app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/predictions", predictionRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/chat", chatRoutes);

// ===============================
// BASIC ROUTES
// ===============================

app.get("/", (req, res) => {
  res.status(200).send("MatchPulse Backend is Running!");
});

app.get("/api/test", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Frontend and Backend Connected Successfully!"
  });
});

app.get("/api/db-test", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");

    res.status(200).json({
      success: true,
      message: "PostgreSQL Connected Successfully!",
      time: result.rows[0].now
    });
  } catch (error) {
    console.error("Database Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Database Connection Failed!"
    });
  }
});

app.get("/api/protected", authMiddleware, (req, res) => {
  res.status(200).json({
    success: true,
    message: "Protected API Accessed Successfully!",
    user: req.user
  });
});

// ===============================
// SOCKET.IO SETUP
// ===============================

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
    credentials: true
  }
});

// Make Socket.IO available to controllers
app.set("io", io);

// ===============================
// SOCKET AUTHENTICATION
// ===============================

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error("Authentication required"));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    socket.userId = decoded.id || decoded.userId;

    if (!socket.userId) {
      return next(new Error("Invalid user information"));
    }

    next();
  } catch (error) {
    next(new Error("Invalid or expired token"));
  }
});

// ===============================
// GENERATE AI ANSWER
// ===============================

const generateAIReply = async (question) => {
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
    { body: { question } },
    fakeResponse
  );

  if (
    statusCode !== 200 ||
    !responseData ||
    !responseData.answer
  ) {
    throw new Error(
      responseData?.message || "AI could not generate a response."
    );
  }

  return responseData.answer;
};

// ===============================
// SOCKET CONNECTION
// ===============================

io.on("connection", (socket) => {
  console.log("Socket Connected:", socket.userId);

  // Verify connected user
  const userReady = (async () => {
    const userResult = await pool.query(
      "SELECT id, name FROM users WHERE id = $1",
      [socket.userId]
    );

    if (userResult.rows.length === 0) {
      throw new Error("User not found");
    }

    socket.userName = userResult.rows[0].name;

    console.log("Socket User Ready:", socket.userName);

    return true;
  })();

  // ===============================
  // JOIN MATCH CHAT ROOM
  // ===============================

  socket.on("chat:join", async (data, callback) => {
    try {
      await userReady;

      const matchId = Number(data?.matchId);

      if (!Number.isInteger(matchId) || matchId <= 0) {
        const response = {
          success: false,
          message: "Invalid match ID."
        };

        if (typeof callback === "function") {
          callback(response);
        }

        return;
      }

      const matchResult = await pool.query(
        "SELECT id FROM matches WHERE id = $1",
        [matchId]
      );

      if (matchResult.rows.length === 0) {
        const response = {
          success: false,
          message: "Match not found."
        };

        if (typeof callback === "function") {
          callback(response);
        }

        return;
      }

      const roomName = `match_${matchId}`;

      socket.join(roomName);

      // Load selected match chat history
      const historyResult = await pool.query(
        `SELECT id, match_id, user_id, user_name, message, created_at
         FROM fan_messages
         WHERE match_id = $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [matchId]
      );

      socket.emit(
        "chat:history",
        historyResult.rows.reverse()
      );

      console.log(
        `${socket.userName} joined chat room ${roomName}`
      );

      if (typeof callback === "function") {
        callback({
          success: true,
          message: "Joined match chat successfully.",
          matchId
        });
      }
    } catch (error) {
      console.error("Chat Join Error:", error.message);

      if (typeof callback === "function") {
        callback({
          success: false,
          message: "Unable to join match chat."
        });
      }
    }
  });

  // ===============================
  // LEAVE MATCH CHAT ROOM
  // ===============================

  socket.on("chat:leave", (data) => {
    const matchId = Number(data?.matchId);

    if (!Number.isInteger(matchId) || matchId <= 0) {
      return;
    }

    const roomName = `match_${matchId}`;

    socket.leave(roomName);

    console.log(
      `${socket.userName || socket.userId} left ${roomName}`
    );
  });

  // ===============================
  // DISABLE OLD GLOBAL FAN CHAT
  // ===============================

  socket.on("fan:send", () => {
    socket.emit("fan:error", {
      message: "Please use the match-wise chat to send messages."
    });
  });

  // ===============================
  // ASK THE MATCH
  // ===============================

  socket.on("ai:ask", async (data) => {
    try {
      await userReady;

      const question = data?.question?.trim();

      if (!question) {
        socket.emit("ai:error", {
          message: "Please enter a question."
        });
        return;
      }

      if (question.length > 500) {
        socket.emit("ai:error", {
          message: "Question cannot exceed 500 characters."
        });
        return;
      }

      const answer = await generateAIReply(question);

      socket.emit("ai:reply", {
        answer,
        created_at: new Date().toISOString()
      });

      console.log("Ask the Match AI Reply Sent:", answer);
    } catch (error) {
      console.error("Ask the Match Error:", error.message);

      socket.emit("ai:error", {
        message: "AI could not answer right now. Please try again."
      });
    }
  });

  // ===============================
  // USER LOADING ERRORS
  // ===============================

  userReady.catch((error) => {
    console.error("Socket User Error:", error.message);

    socket.emit("fan:error", {
      message: "Unable to load user data. Please reconnect."
    });

    socket.disconnect(true);
  });

  // ===============================
  // DISCONNECT
  // ===============================

  socket.on("disconnect", () => {
    console.log("Socket Disconnected:", socket.userId);
  });
});

// ===============================
// START MATCH SIMULATOR
// ===============================

startMatchSimulator(io);

// ===============================
// START SERVER
// ===============================

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`MatchPulse Server running on port ${PORT}`);
});
