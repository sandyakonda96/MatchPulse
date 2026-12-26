
import { io } from "socket.io-client";

// Production backend URL (Render)
const SOCKET_URL = "https://matchpulse-xn7v.onrender.com";

const liveSocket = io(SOCKET_URL, {
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
  transports: ["websocket", "polling"],
});

liveSocket.latestMatchData = null;
liveSocket.latestReplay = [];
liveSocket.deliveryHistory = [];
liveSocket.lastSequence = 0;
liveSocket.replayCompleted = false;

const normalizeDelivery = (delivery) => ({
  ...delivery,
  sequence_no: Number(
    delivery.sequence_no ?? delivery.sequenceNo
  ),
  outcome: String(
    delivery.outcome ??
      (
        delivery.is_wicket === true ||
        delivery.is_wicket === "true"
          ? "W"
          : delivery.runs ?? "0"
      )
  ),
});

const mergeDeliveries = (newDeliveries) => {
  const deliveryMap = new Map();

  liveSocket.deliveryHistory.forEach((delivery) => {
    deliveryMap.set(delivery.sequence_no, delivery);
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
    liveSocket.lastSequence = Math.max(
      liveSocket.lastSequence,
      liveSocket.deliveryHistory[
        liveSocket.deliveryHistory.length - 1
      ].sequence_no
    );
  }
};

// CONNECT
liveSocket.on("connect", () => {
  console.log("Socket connected:", liveSocket.id);

  liveSocket.replayCompleted = false;

  liveSocket.emit("match:resume", {
    lastSequence: liveSocket.lastSequence,
  });
});

// DISCONNECT
liveSocket.on("disconnect", (reason) => {
  console.log("Socket disconnected:", reason);
  liveSocket.replayCompleted = false;
});

// CONNECTION ERROR
liveSocket.on("connect_error", (error) => {
  console.error(
    "Socket connection error:",
    error.message
  );
});

// MISSED DELIVERIES
liveSocket.on("match:replay", (data) => {
  if (!data) return;

  const missedDeliveries = Array.isArray(data.deliveries)
    ? data.deliveries
    : [];

  liveSocket.latestReplay = missedDeliveries;

  mergeDeliveries(missedDeliveries);

  if (data.latestSequence !== undefined) {
    liveSocket.lastSequence = Math.max(
      liveSocket.lastSequence,
      Number(data.latestSequence) || 0
    );
  }

  liveSocket.replayCompleted = true;

  console.log(
    "Replay completed. Total deliveries:",
    liveSocket.deliveryHistory.length,
    "Last sequence:",
    liveSocket.lastSequence
  );
});

// LIVE MATCH UPDATE
liveSocket.on("match:update", (data) => {
  if (!data) return;

  liveSocket.latestMatchData = data;

  if (!liveSocket.replayCompleted) return;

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
        ? latestBall.value ??
          latestBall.result ??
          latestBall.runs ??
          (latestBall.wicket ? "W" : "0")
        : latestBall;

    mergeDeliveries([
      {
        match_id: data.matchId ?? data.match_id ?? data.id,
        sequence_no: sequenceNo,
        outcome,
      },
    ]);
  }
});

// FAN CHAT EVENTS
liveSocket.on("fan:history", (messages) => {
  console.log("Fan chat history received:", messages);
});

liveSocket.on("fan:message", (message) => {
  console.log("New fan message received:", message);
});

export default liveSocket;
