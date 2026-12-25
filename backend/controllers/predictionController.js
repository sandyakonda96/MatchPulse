
const pool = require("../config/db");

// Create a prediction
const createPrediction = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      match_id,
      innings,
      over_number,
      predicted_bucket,
    } = req.body;

    // Validate required fields
    if (
      match_id === undefined ||
      innings === undefined ||
      over_number === undefined ||
      predicted_bucket === undefined
    ) {
      return res.status(400).json({
        message: "All prediction fields are required",
      });
    }

    const matchId = Number(match_id);
    const inningsNumber = Number(innings);
    const overNumber = Number(over_number);
    const bucket = Number(predicted_bucket);

    if (
      !Number.isInteger(matchId) ||
      !Number.isInteger(inningsNumber) ||
      !Number.isInteger(overNumber) ||
      !Number.isInteger(bucket) ||
      matchId <= 0 ||
      inningsNumber <= 0 ||
      overNumber <= 0 ||
      bucket < 1 ||
      bucket > 6
    ) {
      return res.status(400).json({
        message: "Invalid prediction details",
      });
    }

    // Get current match state
    const matchResult = await pool.query(
      `SELECT id, innings, overs, balls, status
       FROM matches
       WHERE id = $1`,
      [matchId]
    );

    if (matchResult.rows.length === 0) {
      return res.status(404).json({
        message: "Match not found",
      });
    }

    const match = matchResult.rows[0];

    // Match must be live
    if (String(match.status).toLowerCase() !== "live") {
      return res.status(400).json({
        message: "Predictions are available only for live matches",
      });
    }

    // Validate innings
    if (Number(match.innings) !== inningsNumber) {
      return res.status(400).json({
        message: "Invalid innings",
      });
    }

    // Only next over prediction is allowed
    const nextOver = Number(match.overs) + 1;

    if (overNumber !== nextOver) {
      return res.status(400).json({
        message: "You can predict only for the next over",
      });
    }

    // Lock prediction after the first ball starts
    if (Number(match.balls) > 0) {
      return res.status(400).json({
        message:
          "Predictions are locked because this over has already started",
      });
    }

    // Bucket lower limits
    const bucketLowerLimits = {
      1: 0,
      2: 4,
      3: 7,
      4: 10,
      5: 13,
      6: 16,
    };

    const predictedRuns = bucketLowerLimits[bucket];

    // Insert prediction
    const result = await pool.query(
      `INSERT INTO predictions
       (
         user_id,
         match_id,
         innings,
         over_number,
         predicted_runs,
         predicted_bucket,
         status
       )
       VALUES ($1, $2, $3, $4, $5, $6, 'pending')
       ON CONFLICT (user_id, match_id, innings, over_number)
       DO NOTHING
       RETURNING *`,
      [
        userId,
        matchId,
        inningsNumber,
        overNumber,
        predictedRuns,
        bucket,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({
        message: "You have already submitted a prediction for this over",
      });
    }

    return res.status(201).json({
      message: "Prediction submitted successfully",
      prediction: result.rows[0],
    });
  } catch (error) {
    console.error("Create Prediction Error:", error);

    return res.status(500).json({
      message: "Failed to submit prediction",
    });
  }
};

// Get logged-in user's predictions
const getMyPredictions = async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      `SELECT *
       FROM predictions
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );

    return res.status(200).json(result.rows);
  } catch (error) {
    console.error("Get My Predictions Error:", error);

    return res.status(500).json({
      message: "Failed to fetch predictions",
    });
  }
};

// Get prediction results for logged-in user
const getPredictionResults = async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      `SELECT *
       FROM predictions
       WHERE user_id = $1
         AND status = 'completed'
       ORDER BY created_at DESC`,
      [userId]
    );

    return res.status(200).json(result.rows);
  } catch (error) {
    console.error("Get Prediction Results Error:", error);

    return res.status(500).json({
      message: "Failed to fetch prediction results",
    });
  }
};

// Get leaderboard
const getLeaderboard = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         u.id AS user_id,
         u.name,
         COALESCE(SUM(p.points), 0)::INTEGER AS total_points,
         COUNT(p.id)::INTEGER AS total_predictions,
         COUNT(
           CASE WHEN p.points = 10 THEN 1 END
         )::INTEGER AS correct_predictions
       FROM users u
       LEFT JOIN predictions p
         ON p.user_id = u.id
        AND p.status = 'completed'
       GROUP BY u.id, u.name
       ORDER BY total_points DESC, correct_predictions DESC, u.name ASC`
    );

    return res.status(200).json(result.rows);
  } catch (error) {
    console.error("Get Leaderboard Error:", error);

    return res.status(500).json({
      message: "Failed to fetch leaderboard",
    });
  }
};

module.exports = {
  createPrediction,
  getMyPredictions,
  getPredictionResults,
  getLeaderboard,
};
