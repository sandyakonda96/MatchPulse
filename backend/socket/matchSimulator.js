
const pool = require("../config/db");
const { notifyAllUsers } = require("../utils/notificationService");

// ======================================
// CONFIGURATION
// ======================================

const MAX_LIVE_MATCHES = 2;
const MAX_OVERS = 20;
const MAX_WICKETS = 10;
const BALL_INTERVAL = 3000;

const matchStates = new Map();
const simulatorIntervals = new Map();
const updatingMatches = new Set();

let simulatorStarted = false;

// ======================================
// RULE-BASED COMMENTARY (FREE)
// ======================================

const generateRuleBasedCommentary = (delivery) => {
  const { runs, isWicket, overNumber, ballNumber } = delivery;

  const ballInfo = `(${overNumber}.${ballNumber})`;

  if (isWicket) {
    return `WICKET! A breakthrough for the bowling side ${ballInfo}.`;
  }

  if (runs === 6) {
    return `SIX! Massive hit over the boundary ${ballInfo}.`;
  }

  if (runs === 4) {
    return `FOUR! Beautiful boundary shot ${ballInfo}.`;
  }

  if (runs === 0) {
    return `Dot ball! Excellent delivery from the bowler ${ballInfo}.`;
  }

  if (runs === 1) {
    return `Quick single taken ${ballInfo}.`;
  }

  if (runs === 2) {
    return `Good running between the wickets. Two runs added ${ballInfo}.`;
  }

  if (runs === 3) {
    return `Excellent running! Three runs collected ${ballInfo}.`;
  }

  return `${runs} runs scored ${ballInfo}.`;
};

// ======================================
// SAVE RULE-BASED COMMENTARY
// WITHOUT BLOCKING LIVE FEED
// ======================================

const updateAICommentary = async (io, state, delivery) => {
  try {
    const commentary = generateRuleBasedCommentary(delivery);

    // Update original delivery commentary.
    await pool.query(
      `UPDATE deliveries
       SET commentary = $1
       WHERE match_id = $2
         AND sequence_no = $3`,
      [
        commentary,
        delivery.matchId,
        delivery.sequenceNo,
      ]
    );

    // Do not overwrite a newer ball's commentary.
    if (
      state.sequenceNo !== delivery.sequenceNo ||
      state.status !== "LIVE"
    ) {
      return;
    }

    // Update only if this delivery is still latest in DB.
    const result = await pool.query(
      `UPDATE matches
       SET commentary = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
         AND (
           SELECT COALESCE(MAX(sequence_no), 0)
           FROM deliveries
           WHERE match_id = $2
         ) = $3
       RETURNING id`,
      [
        commentary,
        delivery.matchId,
        delivery.sequenceNo,
      ]
    );

    if (
      result.rowCount === 0 ||
      state.sequenceNo !== delivery.sequenceNo ||
      state.status !== "LIVE"
    ) {
      return;
    }

    state.commentary = commentary;

    broadcastLiveUpdate(io, state);

    console.log(
      `Match ${delivery.matchId}: Rule-based commentary saved for sequence ${delivery.sequenceNo}.`
    );
  } catch (error) {
    console.error(
      `Match ${delivery.matchId} Commentary Save Error:`,
      error.message
    );
  }
};

// ======================================
// BALL OUTCOMES
// ======================================

const outcomes = [
  { runs: 0, weight: 25 },
  { runs: 1, weight: 30 },
  { runs: 2, weight: 15 },
  { runs: 3, weight: 3 },
  { runs: 4, weight: 15 },
  { runs: 6, weight: 8 },
  { runs: "W", weight: 4 },
];

const getRandomBall = () => {
  const totalWeight = outcomes.reduce(
    (sum, item) => sum + item.weight,
    0
  );

  let random = Math.random() * totalWeight;

  for (const item of outcomes) {
    random -= item.weight;

    if (random <= 0) {
      return item.runs;
    }
  }

  return 1;
};

// ======================================
// RUN RATE
// ======================================

const calculateRunRate = (state) => {
  const legalBalls = state.overs * 6 + state.balls;

  if (legalBalls === 0) {
    return 0;
  }

  return Number(
    ((state.score / legalBalls) * 6).toFixed(2)
  );
};

// ======================================
// LOAD LIVE MATCHES
// ======================================

const loadLiveMatches = async () => {
  await pool.query(`
    ALTER TABLE matches
    ADD COLUMN IF NOT EXISTS current_over_runs INTEGER DEFAULT 0
  `);

  const result = await pool.query(
    `SELECT *
     FROM matches
     WHERE UPPER(status) = 'LIVE'
     ORDER BY id DESC
     LIMIT $1`,
    [MAX_LIVE_MATCHES]
  );

  if (result.rows.length === 0) {
    console.log("No LIVE matches found.");
    return [];
  }

  const loadedMatches = [];

  for (const match of result.rows) {
    const state = {
      matchId: match.id,
      team1: match.team1,
      team2: match.team2,
      battingTeam: match.batting_team,
      bowlingTeam: match.bowling_team,
      score: Number(match.score || 0),
      wickets: Number(match.wickets || 0),
      overs: Number(match.overs || 0),
      balls: Number(match.balls || 0),
      innings: Number(match.innings || 1),
      status: match.status,
      recentBalls: match.recent_balls || [],
      commentary: match.commentary || "Match is starting!",
      currentOverRuns: Number(match.current_over_runs || 0),
      sequenceNo: 0,
      runRate: 0,
      target: null,
    };

    const sequenceResult = await pool.query(
      `SELECT COALESCE(MAX(sequence_no), 0) AS last_sequence
       FROM deliveries
       WHERE match_id = $1`,
      [state.matchId]
    );

    state.sequenceNo = Number(
      sequenceResult.rows[0].last_sequence
    );

    const firstInningsResult = await pool.query(
      `SELECT COALESCE(SUM(runs), 0) AS total_runs
       FROM deliveries
       WHERE match_id = $1
         AND innings = 1`,
      [state.matchId]
    );

    const firstInningsScore = Number(
      firstInningsResult.rows[0].total_runs || 0
    );

    state.target =
      state.innings === 2
        ? firstInningsScore + 1
        : null;

    if (state.innings > 2) {
      state.status = "COMPLETED";
      state.commentary = "Match completed.";
    }

    state.runRate = calculateRunRate(state);

    matchStates.set(state.matchId, state);

    await saveMatchToDatabase(state);

    loadedMatches.push(state);

    console.log("--------------------------------");
    console.log("Match Loaded:", state.matchId);
    console.log("Teams:", state.team1, "vs", state.team2);
    console.log("Current Innings:", state.innings);
    console.log("Last Delivery Sequence:", state.sequenceNo);
    console.log("Match Status:", state.status);
    console.log("--------------------------------");
  }

  return loadedMatches;
};

// ======================================
// RUN BUCKET CALCULATION
// ======================================

const getRunBucket = (runs) => {
  if (runs <= 3) return 1;
  if (runs <= 6) return 2;
  if (runs <= 9) return 3;
  if (runs <= 12) return 4;
  if (runs <= 15) return 5;
  return 6;
};

// ======================================
// SETTLE OVER PREDICTIONS
// ======================================

const settleOverPredictions = async (
  matchId,
  innings,
  overNumber,
  actualRuns
) => {
  try {
    const actualBucket = getRunBucket(Number(actualRuns));

    const result = await pool.query(
      `UPDATE predictions
       SET
         actual_runs = $1,
         points = CASE
           WHEN COALESCE(
             predicted_bucket,
             CASE
               WHEN predicted_runs <= 3 THEN 1
               WHEN predicted_runs <= 6 THEN 2
               WHEN predicted_runs <= 9 THEN 3
               WHEN predicted_runs <= 12 THEN 4
               WHEN predicted_runs <= 15 THEN 5
               ELSE 6
             END
           ) = $5 THEN 10

           WHEN ABS(
             COALESCE(
               predicted_bucket,
               CASE
                 WHEN predicted_runs <= 3 THEN 1
                 WHEN predicted_runs <= 6 THEN 2
                 WHEN predicted_runs <= 9 THEN 3
                 WHEN predicted_runs <= 12 THEN 4
                 WHEN predicted_runs <= 15 THEN 5
                 ELSE 6
               END
             ) - $5
           ) = 1 THEN 3

           ELSE 0
         END,
         status = 'completed'
       WHERE match_id = $2
         AND innings = $3
         AND over_number = $4
         AND status = 'pending'
       RETURNING id`,
      [
        Number(actualRuns),
        matchId,
        Number(innings),
        Number(overNumber),
        actualBucket,
      ]
    );

    console.log(
      `Match ${matchId}: Predictions settled for innings ${innings}, over ${overNumber}: ${result.rows.length}`
    );

    return result.rows.length;
  } catch (error) {
    console.error(
      `Match ${matchId} Prediction Scoring Error:`,
      error.message
    );

    return 0;
  }
};

// ======================================
// COMPLETE MATCH
// ======================================

const completeMatch = (state, winner, message) => {
  state.status = "COMPLETED";
  state.commentary = message;

  if (winner) {
    state.commentary += ` Winner: ${winner}.`;
  }

  console.log(
    `MATCH ${state.matchId} COMPLETED:`,
    state.commentary
  );
};

// ======================================
// SIMULATE ONE BALL
// ======================================

const simulateBall = (state) => {
  if (state.status !== "LIVE") {
    return null;
  }

  if (state.innings < 1 || state.innings > 2) {
    completeMatch(state, null, "Match completed.");
    return null;
  }

  const result = getRandomBall();

  const currentInnings = state.innings;
  const currentBattingTeam = state.battingTeam;

  const overNumber = state.overs + 1;
  const ballNumber = state.balls + 1;

  let ballText;
  let commentary;
  let event = null;

  if (result === "W") {
    state.wickets += 1;
    ballText = "W";

    commentary = "WICKET! The batter is out.";

    event = {
      type: "wicket",
      title: "Wicket!",
      message: `${currentBattingTeam} lost a wicket in innings ${currentInnings}.`,
    };
  } else {
    state.score += result;
    state.currentOverRuns += result;

    ballText = String(result);

    if (result === 6) {
      commentary = "SIX! Excellent shot over the boundary!";

      event = {
        type: "six",
        title: "Six!",
        message: `${currentBattingTeam} scored a six.`,
      };
    } else if (result === 4) {
      commentary = "FOUR! Beautiful boundary!";

      event = {
        type: "four",
        title: "Four!",
        message: `${currentBattingTeam} scored a four.`,
      };
    } else if (result === 0) {
      commentary = "Dot ball! No runs added.";
    } else {
      commentary = `${result} run${result > 1 ? "s" : ""} scored.`;
    }
  }

  state.balls += 1;

  let overCompleted = false;

  if (state.balls === 6) {
    state.overs += 1;
    state.balls = 0;
    overCompleted = true;
  }

  state.sequenceNo += 1;

  const delivery = {
    matchId: state.matchId,
    sequenceNo: state.sequenceNo,
    innings: currentInnings,
    overNumber,
    ballNumber,
    runs: result === "W" ? 0 : result,
    isWicket: result === "W",
    outcome: ballText,
    commentary,
  };

  state.recentBalls.unshift(ballText);
  state.recentBalls = state.recentBalls.slice(0, 12);

  const inningsEnded =
    state.overs >= MAX_OVERS ||
    state.wickets >= MAX_WICKETS;

  const targetReached =
    currentInnings === 2 &&
    state.target !== null &&
    state.score >= state.target;

  let completedOver = null;

  if (overCompleted || inningsEnded) {
    completedOver = {
      innings: currentInnings,
      overNumber,
      actualRuns: state.currentOverRuns,
    };

    state.currentOverRuns = 0;
  }

  if (targetReached) {
    completeMatch(
      state,
      currentBattingTeam,
      `${currentBattingTeam} chased the target successfully.`
    );
  } else if (inningsEnded && currentInnings === 1) {
    const firstInningsScore = state.score;

    const previousBattingTeam = state.battingTeam;

    state.battingTeam = state.bowlingTeam;
    state.bowlingTeam = previousBattingTeam;

    state.innings = 2;
    state.target = firstInningsScore + 1;

    state.score = 0;
    state.wickets = 0;
    state.overs = 0;
    state.balls = 0;
    state.currentOverRuns = 0;
    state.recentBalls = [];

    state.commentary =
      `First innings completed. ${state.battingTeam} need ${state.target} runs to win.`;
  } else if (inningsEnded && currentInnings === 2) {
    const firstInningsScore = state.target - 1;

    if (state.score === firstInningsScore) {
      completeMatch(state, null, "Match tied!");
    } else {
      const winner = state.bowlingTeam;

      completeMatch(
        state,
        winner,
        `${state.battingTeam} could not reach the target.`
      );
    }
  } else if (currentInnings === 2 && state.target !== null) {
    const runsNeeded = state.target - state.score;

    state.commentary =
      `${commentary} ${state.battingTeam}: ` +
      `${state.score}/${state.wickets} ` +
      `(${state.overs}.${state.balls} overs). ` +
      `${runsNeeded} runs needed to win.`;
  } else {
    state.commentary =
      `${commentary} ${state.battingTeam}: ` +
      `${state.score}/${state.wickets} ` +
      `(${state.overs}.${state.balls} overs).`;
  }

  state.runRate = calculateRunRate(state);

  return {
    delivery,
    completedOver,
    event,
  };
};

// ======================================
// SAVE DELIVERY
// ======================================

const saveDeliveryToDatabase = async (delivery) => {
  await pool.query(
    `INSERT INTO deliveries
     (
       match_id,
       sequence_no,
       innings,
       over_number,
       ball_number,
       runs,
       is_wicket,
       outcome,
       commentary
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      delivery.matchId,
      delivery.sequenceNo,
      delivery.innings,
      delivery.overNumber,
      delivery.ballNumber,
      delivery.runs,
      delivery.isWicket,
      delivery.outcome,
      delivery.commentary,
    ]
  );
};

// ======================================
// SAVE MATCH
// ======================================

const saveMatchToDatabase = async (state) => {
  if (!state.matchId) {
    return;
  }

  await pool.query(
    `UPDATE matches
     SET
       batting_team = $1,
       bowling_team = $2,
       score = $3,
       wickets = $4,
       overs = $5,
       balls = $6,
       innings = $7,
       status = $8,
       recent_balls = $9::jsonb,
       commentary = $10,
       current_over_runs = $11,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $12`,
    [
      state.battingTeam,
      state.bowlingTeam,
      state.score,
      state.wickets,
      state.overs,
      state.balls,
      state.innings,
      state.status,
      JSON.stringify(state.recentBalls),
      state.commentary,
      state.currentOverRuns,
      state.matchId,
    ]
  );
};

// ======================================
// BROADCAST MATCH UPDATE
// ======================================

const broadcastLiveUpdate = (io, state) => {
  const update = {
    ...state,
    recentBalls: [...state.recentBalls],
  };

  io.sockets.sockets.forEach((socket) => {
    if (!socket.data.pendingLiveUpdates) {
      socket.data.pendingLiveUpdates = [];
    }

    if (socket.data.isReplaying) {
      socket.data.pendingLiveUpdates.push(update);
    } else {
      socket.emit("match:update", update);
    }
  });
};

// ======================================
// SOCKET CONNECTION AND DELIVERY REPLAY
// ======================================

const setupSocketConnections = (io) => {
  io.on("connection", (socket) => {
    console.log("Simulator Connected:", socket.id);

    socket.data.isReplaying = false;
    socket.data.pendingLiveUpdates = [];

    for (const state of matchStates.values()) {
      socket.emit("match:update", {
        ...state,
        recentBalls: [...state.recentBalls],
      });
    }

    socket.on("match:resume", async (data = {}) => {
      if (socket.data.isReplaying) {
        return;
      }

      try {
        const requestedMatchId = Number(data.matchId);

        const matchId =
          Number.isInteger(requestedMatchId) &&
          matchStates.has(requestedMatchId)
            ? requestedMatchId
            : Array.from(matchStates.keys()).at(-1);

        const state = matchStates.get(matchId);

        if (!state) {
          socket.emit("match:replay:error", {
            message: "Match not found.",
          });
          return;
        }

        const parsedSequence = Number(data.lastSequence);

        const lastSequence = Number.isSafeInteger(parsedSequence)
          ? Math.max(0, parsedSequence)
          : 0;

        socket.data.isReplaying = true;
        socket.data.replayMatchId = matchId;
        socket.data.pendingLiveUpdates = [];

        const boundaryResult = await pool.query(
          `SELECT COALESCE(MAX(sequence_no), 0) AS latest_sequence
           FROM deliveries
           WHERE match_id = $1`,
          [matchId]
        );

        const replayBoundary = Number(
          boundaryResult.rows[0].latest_sequence
        );

        const result = await pool.query(
          `SELECT *
           FROM deliveries
           WHERE match_id = $1
             AND sequence_no > $2
             AND sequence_no <= $3
           ORDER BY sequence_no ASC`,
          [
            matchId,
            lastSequence,
            replayBoundary,
          ]
        );

        socket.emit("match:replay", {
          matchId,
          deliveries: result.rows,
          lastSequence,
          latestSequence: replayBoundary,
        });

        socket.emit("match:update", {
          ...state,
          recentBalls: [...state.recentBalls],
        });

        const pendingUpdates = socket.data.pendingLiveUpdates || [];

        pendingUpdates
          .filter((update) => update.matchId === matchId)
          .forEach((update) => {
            socket.emit("match:update", update);
          });

        socket.data.pendingLiveUpdates = [];
        socket.data.isReplaying = false;
        socket.data.replayMatchId = null;

        console.log(
          `Match ${matchId}: Replay sent to ${socket.id}: ${result.rows.length} deliveries`
        );
      } catch (error) {
        socket.data.pendingLiveUpdates = [];
        socket.data.isReplaying = false;
        socket.data.replayMatchId = null;

        console.error("Delivery Replay Error:", error.message);

        socket.emit("match:replay:error", {
          message: "Unable to replay missed deliveries.",
        });
      }
    });
  });
};

// ======================================
// RUN ONE MATCH SIMULATOR
// ======================================

const startSingleMatchSimulator = (io, state) => {
  if (state.status !== "LIVE") {
    console.log(
      `Match ${state.matchId} is not LIVE. Simulator skipped.`
    );
    return;
  }

  if (simulatorIntervals.has(state.matchId)) {
    return;
  }

  console.log(
    `Simulator started for Match ${state.matchId}: ${state.team1} vs ${state.team2}`
  );

  const interval = setInterval(async () => {
    const matchId = state.matchId;

    if (
      updatingMatches.has(matchId) ||
      state.status !== "LIVE"
    ) {
      return;
    }

    updatingMatches.add(matchId);

    try {
      const simulationResult = simulateBall(state);

      if (!simulationResult) {
        return;
      }

      const {
        delivery,
        completedOver,
        event,
      } = simulationResult;

      // Save the delivery and scoreboard first.
      await saveDeliveryToDatabase(delivery);
      await saveMatchToDatabase(state);

      // Broadcast the live update immediately.
      broadcastLiveUpdate(io, state);

      // Rule-based commentary runs in the background.
      // No external API or payment is required.
      updateAICommentary(io, state, delivery);

      if (event) {
        try {
          await notifyAllUsers(
            event.title,
            `Match ${matchId}: ${event.message}`,
            "match"
          );
        } catch (notificationError) {
          console.error(
            "Notification Error:",
            notificationError.message
          );
        }
      }

      if (completedOver) {
        const settledCount = await settleOverPredictions(
          matchId,
          completedOver.innings,
          completedOver.overNumber,
          completedOver.actualRuns
        );

        if (settledCount > 0) {
          try {
            await notifyAllUsers(
              "Prediction Results Available!",
              `Match ${matchId}: Innings ${completedOver.innings}, Over ${completedOver.overNumber} completed. Actual runs: ${completedOver.actualRuns}.`,
              "prediction"
            );
          } catch (notificationError) {
            console.error(
              "Prediction Notification Error:",
              notificationError.message
            );
          }
        }
      }

      if (state.status === "COMPLETED") {
        clearInterval(interval);
        simulatorIntervals.delete(matchId);

        console.log(
          `Simulator stopped for Match ${matchId}. Match completed.`
        );
      }
    } catch (error) {
      console.error(
        `Match ${matchId} Live Update Error:`,
        error.message
      );
    } finally {
      updatingMatches.delete(matchId);
    }
  }, BALL_INTERVAL);

  simulatorIntervals.set(state.matchId, interval);
};

// ======================================
// START ALL SELECTED SIMULATORS
// ======================================

const startMatchSimulator = async (io) => {
  if (simulatorStarted) {
    console.log(
      "Match simulators already started. Skipping duplicate start."
    );
    return;
  }

  simulatorStarted = true;

  try {
    const loadedMatches = await loadLiveMatches();

    setupSocketConnections(io);

    if (loadedMatches.length === 0) {
      console.log("No LIVE matches available for simulation.");
      return;
    }

    console.log(
      `Starting simulators for ${loadedMatches.length} LIVE match(es). Maximum allowed: ${MAX_LIVE_MATCHES}.`
    );

    loadedMatches.forEach((state) => {
      startSingleMatchSimulator(io, state);
    });

    console.log("Live Match Simulators Started!");
  } catch (error) {
    simulatorStarted = false;

    console.error(
      "Failed To Start Match Simulators:",
      error.message
    );
  }
};

module.exports = startMatchSimulator;
