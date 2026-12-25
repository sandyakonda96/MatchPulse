
const pool = require("../config/db");

// CREATE NOTIFICATION FOR ALL REGISTERED USERS
const notifyAllUsers = async (title, message, type) => {
  try {
    const result = await pool.query(
      `INSERT INTO notifications
       (user_id, title, message, type)
       SELECT id, $1, $2, $3
       FROM users
       RETURNING id, user_id`,
      [title, message, type]
    );

    console.log(
      `Notification inserted successfully for ${result.rowCount} users.`
    );

    if (result.rowCount === 0) {
      console.log("No registered users found. Notification was not inserted.");
    }

    return result.rowCount;
  } catch (error) {
    console.error("NOTIFICATION INSERT FAILED:", error.message);
    return 0;
  }
};

// CREATE MATCH
const createMatch = async (req, res) => {
  try {
    const {
      team1,
      team2,
      batting_team,
      bowling_team,
      status
    } = req.body;

    if (
      typeof team1 !== "string" ||
      typeof team2 !== "string" ||
      !team1.trim() ||
      !team2.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Both team names are required."
      });
    }

    const firstTeam = team1.trim();
    const secondTeam = team2.trim();

    if (firstTeam.toLowerCase() === secondTeam.toLowerCase()) {
      return res.status(400).json({
        success: false,
        message: "Please enter two different teams."
      });
    }

    const result = await pool.query(
      `INSERT INTO matches
       (team1, team2, batting_team, bowling_team, status)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        firstTeam,
        secondTeam,
        batting_team || firstTeam,
        bowling_team || secondTeam,
        status || "upcoming"
      ]
    );

    const match = result.rows[0];

    console.log("New match created:", match.id);

    // Send notification to all registered users
    const notificationCount = await notifyAllUsers(
      "New Match Added!",
      `${match.team1} vs ${match.team2} match has been added to MatchPulse.`,
      "new_match"
    );

    return res.status(201).json({
      success: true,
      message: "Match created successfully!",
      match,
      notificationsCreated: notificationCount
    });

  } catch (error) {
    console.error("Create Match Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to create match."
    });
  }
};

// GET ALL MATCHES
const getAllMatches = async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM matches ORDER BY created_at DESC"
    );

    return res.status(200).json({
      success: true,
      totalMatches: result.rows.length,
      matches: result.rows
    });
  } catch (error) {
    console.error("Get Matches Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch matches."
    });
  }
};

// GET MATCH BY ID
const getMatchById = async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM matches WHERE id = $1",
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Match not found."
      });
    }

    return res.status(200).json({
      success: true,
      match: result.rows[0]
    });
  } catch (error) {
    console.error("Get Match Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch match."
    });
  }
};

// UPDATE MATCH DETAILS
const updateMatch = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      team1,
      team2,
      batting_team,
      bowling_team,
      status
    } = req.body;

    if (
      typeof team1 !== "string" ||
      typeof team2 !== "string" ||
      !team1.trim() ||
      !team2.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Both team names are required."
      });
    }

    const firstTeam = team1.trim();
    const secondTeam = team2.trim();

    if (firstTeam.toLowerCase() === secondTeam.toLowerCase()) {
      return res.status(400).json({
        success: false,
        message: "Please enter two different teams."
      });
    }

    const previousResult = await pool.query(
      "SELECT status FROM matches WHERE id = $1",
      [id]
    );

    if (previousResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Match not found."
      });
    }

    const previousStatus = previousResult.rows[0].status;

    const result = await pool.query(
      `UPDATE matches
       SET team1 = $1,
           team2 = $2,
           batting_team = $3,
           bowling_team = $4,
           status = $5,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING *`,
      [
        firstTeam,
        secondTeam,
        batting_team || firstTeam,
        bowling_team || secondTeam,
        status || "upcoming",
        id
      ]
    );

    const match = result.rows[0];

    // Notify users only if match status changed
    if (
      String(previousStatus).toLowerCase() !==
      String(match.status).toLowerCase()
    ) {
      await notifyAllUsers(
        "Match Status Updated!",
        `${match.team1} vs ${match.team2} is now ${match.status}.`,
        "match_status"
      );
    }

    return res.status(200).json({
      success: true,
      message: "Match updated successfully!",
      match
    });

  } catch (error) {
    console.error("Update Match Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update match."
    });
  }
};

// DELETE MATCH
const deleteMatch = async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM matches WHERE id = $1 RETURNING id",
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Match not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Match deleted successfully!"
    });
  } catch (error) {
    console.error("Delete Match Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to delete match."
    });
  }
};

// UPDATE LIVE MATCH SCORE
const updateMatchScore = async (req, res) => {
  try {
    const {
      score,
      wickets,
      overs,
      balls,
      innings,
      status,
      recent_balls,
      commentary
    } = req.body;

    const result = await pool.query(
      `UPDATE matches
       SET score = COALESCE($1, score),
           wickets = COALESCE($2, wickets),
           overs = COALESCE($3, overs),
           balls = COALESCE($4, balls),
           innings = COALESCE($5, innings),
           status = COALESCE($6, status),
           recent_balls = COALESCE($7, recent_balls),
           commentary = COALESCE($8, commentary),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $9
       RETURNING *`,
      [
        score ?? null,
        wickets ?? null,
        overs ?? null,
        balls ?? null,
        innings ?? null,
        status ?? null,
        recent_balls ?? null,
        commentary ?? null,
        req.params.id
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Match not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Match score updated successfully!",
      match: result.rows[0]
    });
  } catch (error) {
    console.error("Update Score Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update match score."
    });
  }
};

module.exports = {
  createMatch,
  getAllMatches,
  getMatchById,
  updateMatch,
  deleteMatch,
  updateMatchScore
};
