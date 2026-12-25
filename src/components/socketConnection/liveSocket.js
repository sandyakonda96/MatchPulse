
import { io } from "socket.io-client";

const LAST_SEQUENCE_KEY = "matchpulse_last_sequence";
const HISTORY_KEY = "matchpulse_delivery_history";

const liveSocket = io("http://localhost:5000", {
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  transports: ["websocket", "polling"]
});

liveSocket.latestMatchData = null;
liveSocket.latestReplay = [];
liveSocket.deliveryHistory = [];
liveSocket.lastSequence = 0;
liveSocket.replayCompleted = false;

let activeMatchId = null;
let resumeRequested = false;

// ------------------------------------
// Local storage helpers
// ------------------------------------

const getStorageKey = (key, matchId) => {
  return `${key}_${matchId}`;
};

const readStorage = (key, fallback) => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch (error) {
    console.error("Storage read error:", error.message);
    return fallback;
  }
};

const saveStorage = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error("Storage save error:", error.message);
  }
};

// ------------------------------------
// Normalize delivery data
// ------------------------------------

const normalizeDelivery = (delivery) => {
  const sequenceNo = Number(
    delivery.sequence_no ?? delivery.sequenceNo
  );

  const isWicket =
    delivery.is_wicket === true ||
    delivery.is_wicket === "true" ||
    delivery.wicket === true;

  return {
    ...delivery,
    sequence_no: sequenceNo,
    outcome: String(
      delivery.outcome ??
      delivery.value ??
      delivery.result ??
      delivery.runs ??
      (isWicket ? "W" : "0")
    )
  };
};

// ------------------------------------
// Load selected match history
// ------------------------------------

const loadMatchHistory = (matchId) => {
  if (!matchId || activeMatchId === String(matchId)) {
    return;
  }

  activeMatchId = String(matchId);

  const historyKey = getStorageKey(HISTORY_KEY, activeMatchId);
  const sequenceKey = getStorageKey(
    LAST_SEQUENCE_KEY,
    activeMatchId
  );

  const savedHistory = readStorage(historyKey, []);
  const savedSequence = Number(
    localStorage.getItem(sequenceKey) || 0
  );

  liveSocket.deliveryHistory = Array.isArray(savedHistory)
    ? savedHistory
        .map(normalizeDelivery)
        .filter((item) => Number.isFinite(item.sequence_no))
        .sort((a, b) => a.sequence_no - b.sequence_no)
    : [];

  const historySequence =
    liveSocket.deliveryHistory.length > 0
      ? liveSocket.deliveryHistory[
          liveSocket.deliveryHistory.length - 1
        ].sequence_no
      : 0;

  liveSocket.lastSequence = Math.max(
    Number.isFinite(savedSequence) ? savedSequence : 0,
    historySequence
  );
};

// ------------------------------------
// Save current match history
// ------------------------------------

const persistHistory = () => {
  if (!activeMatchId) return;

  saveStorage(
    getStorageKey(HISTORY_KEY, activeMatchId),
    liveSocket.deliveryHistory
  );

  localStorage.setItem(
    getStorageKey(LAST_SEQUENCE_KEY, activeMatchId),
    String(liveSocket.lastSequence)
  );
};

// ------------------------------------
// Merge deliveries without duplicates
// ------------------------------------

const mergeDeliveries = (newDeliveries) => {
  const deliveryMap = new Map();

  liveSocket.deliveryHistory.forEach((delivery) => {
    deliveryMap.set(
      Number(delivery.sequence_no),
      delivery
    );
  });

  newDeliveries.forEach((delivery) => {
    const normalized = normalizeDelivery(delivery);

    if (
      Number.isFinite(normalized.sequence_no) &&
      normalized.sequence_no > 0
    ) {
      deliveryMap.set(
        normalized.sequence_no,
        normalized
      );
    }
  });

  liveSocket.deliveryHistory = Array.from(
    deliveryMap.values()
  ).sort(
    (a, b) => a.sequence_no - b.sequence_no
  );

  if (liveSocket.deliveryHistory.length > 0) {
    const latestSequence =
      liveSocket.deliveryHistory[
        liveSocket.deliveryHistory.length - 1
      ].sequence_no;

    liveSocket.lastSequence = Math.max(
      liveSocket.lastSequence,
      latestSequence
    );
  }

  persistHistory();
};

// ------------------------------------
// Request missed deliveries
// ------------------------------------

const requestReplay = (matchId) => {
  if (
    !matchId ||
    resumeRequested ||
    !liveSocket.connected
  ) {
    return;
  }

  loadMatchHistory(matchId);

  resumeRequested = true;
  liveSocket.replayCompleted = false;

  liveSocket.emit("match:resume", {
    lastSequence: liveSocket.lastSequence
  });

  console.log(
    "Replay requested:",
    matchId,
    "Last sequence:",
    liveSocket.lastSequence
  );
};

// ------------------------------------
// Socket connection
// ------------------------------------

liveSocket.on("connect", () => {
  console.log("Socket connected:", liveSocket.id);

  resumeRequested = false;
  liveSocket.replayCompleted = false;
});

liveSocket.on("disconnect", (reason) => {
  console.log("Socket disconnected:", reason);

  resumeRequested = false;
  liveSocket.replayCompleted = false;
});

liveSocket.on("connect_error", (error) => {
  console.error(
    "Socket connection error:",
    error.message
  );
});

// ------------------------------------
// Receive initial scoreboard
// ------------------------------------

liveSocket.on("match:update", (data) => {
  if (!data) return;

  liveSocket.latestMatchData = data;

  const matchId =
    data.matchId ??
    data.match_id ??
    data.id;

  // Identify match and request replay once.
  if (!resumeRequested) {
    requestReplay(matchId);
    return;
  }

  // Wait until missed deliveries arrive.
  if (!liveSocket.replayCompleted) {
    return;
  }

  const sequenceNo = Number(
    data.sequenceNo ?? data.sequence_no
  );

  let recentBalls =
    data.recentBalls ??
    data.recent_balls ??
    [];

  if (typeof recentBalls === "string") {
    try {
      recentBalls = JSON.parse(recentBalls);
    } catch {
      recentBalls = [];
    }
  }

  // Add only the latest new delivery.
  if (
    Number.isFinite(sequenceNo) &&
    sequenceNo > liveSocket.lastSequence &&
    Array.isArray(recentBalls) &&
    recentBalls.length > 0
  ) {
    const latestBall =
      recentBalls[recentBalls.length - 1];

    const outcome =
      typeof latestBall === "object"
        ? (
            latestBall.value ??
            latestBall.result ??
            latestBall.runs ??
            (latestBall.wicket ? "W" : "0")
          )
        : latestBall;

    mergeDeliveries([
      {
        match_id: matchId,
        sequence_no: sequenceNo,
        outcome
      }
    ]);
  }
});

// ------------------------------------
// Receive missed delivery history
// ------------------------------------

liveSocket.on("match:replay", (data) => {
  if (!data) return;

  const deliveries = Array.isArray(data.deliveries)
    ? data.deliveries
    : [];

  liveSocket.latestReplay = deliveries;

  mergeDeliveries(deliveries);

  const latestSequence = Number(data.latestSequence);

  if (Number.isFinite(latestSequence)) {
    liveSocket.lastSequence = Math.max(
      liveSocket.lastSequence,
      latestSequence
    );
  }

  persistHistory();

  liveSocket.replayCompleted = true;

  console.log(
    "Replay completed.",
    "Received:", deliveries.length,
    "Total history:", liveSocket.deliveryHistory.length,
    "Last sequence:", liveSocket.lastSequence
  );
});

// ------------------------------------
// Replay error
// ------------------------------------

liveSocket.on("match:replay:error", (error) => {
  console.error(
    "Replay failed:",
    error?.message || "Unknown error"
  );

  resumeRequested = false;
  liveSocket.replayCompleted = false;
});

// ------------------------------------
// Fan chat events
// ------------------------------------

liveSocket.on("fan:history", (messages) => {
  console.log("Fan chat history received:", messages);
});

liveSocket.on("fan:message", (message) => {
  console.log("New fan message received:", message);
});

export default liveSocket;
