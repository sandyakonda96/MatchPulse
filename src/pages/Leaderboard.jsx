
import React, { useEffect, useState } from "react";
import { Trophy, Users, Medal, RefreshCw } from "lucide-react";
import API from "../services/api";
import "./Leaderboard.css";

function Leaderboard() {
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const currentUser = JSON.parse(
    localStorage.getItem("user") || "null"
  );

  const fetchLeaderboard = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await API.get(
        "/api/predictions/leaderboard",
        { headers: { "Cache-Control": "no-cache" } }
      );

      const data = response.data;

      // Backend directly returns an array
      const leaderboard = Array.isArray(data)
        ? data
        : data.leaderboard || [];

      const rankedPlayers = leaderboard.map((player, index) => ({
        ...player,
        rank: index + 1
      }));

      setPlayers(rankedPlayers);
    } catch (err) {
      console.error("Leaderboard Error:", err);
      setError(
        err.response?.data?.message ||
        "Unable to load leaderboard. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaderboard();
  }, []);

  const myPlayer = players.find(
    (player) =>
      Number(player.user_id) === Number(currentUser?.id)
  );

  const totalPlayers = players.length;
  const myRank = myPlayer?.rank || "-";
  const myPoints = Number(myPlayer?.total_points || 0);
  const myCorrect = Number(myPlayer?.correct_predictions || 0);

  const getRank = (rank) => {
    if (rank === 1) return "🥇";
    if (rank === 2) return "🥈";
    if (rank === 3) return "🥉";
    return `#${rank}`;
  };

  return (
    <div className="leaderboard-page">
      <div className="welcome-section">
        <div>
          <h1>Leaderboard 🏆</h1>
          <p>
            Compete with cricket fans and become the prediction champion.
          </p>
        </div>
      </div>

      <div className="leaderboard-stats">
        <div className="stat-card">
          <span>Your Rank</span>
          <h2>{loading ? "..." : `#${myRank}`}</h2>
          <p>Current Position</p>
        </div>

        <div className="stat-card">
          <span>Total Points</span>
          <h2>{loading ? "..." : myPoints.toLocaleString()}</h2>
          <p>Your Earned Points</p>
        </div>

        <div className="stat-card">
          <span>Correct Predictions</span>
          <h2>{loading ? "..." : myCorrect}</h2>
          <p>Successful Predictions</p>
        </div>
      </div>

      <section className="matches-section">
        <div className="section-heading">
          <h2>
            <Trophy size={22} style={{ marginRight: "8px" }} />
            Top Players
          </h2>

          <span>
            <Users size={16} style={{ marginRight: "5px" }} />
            {totalPlayers} Players
          </span>
        </div>

        {loading ? (
          <div className="leaderboard-message" role="status">
            <RefreshCw size={24} className="leaderboard-loader" />
            <p>Loading leaderboard...</p>
          </div>
        ) : error ? (
          <div className="leaderboard-message" role="alert">
            <p>{error}</p>
            <button onClick={fetchLeaderboard}>
              Try Again
            </button>
          </div>
        ) : players.length === 0 ? (
          <div className="leaderboard-message">
            <Medal size={30} />
            <p>
              No players available yet. Submit a prediction to get started!
            </p>
          </div>
        ) : (
          <div className="leaderboard-table-wrapper">
            <table className="leaderboard-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Player</th>
                  <th>Points</th>
                  <th>Predictions</th>
                  <th>Correct</th>
                  <th>Accuracy</th>
                </tr>
              </thead>

              <tbody>
                {players.map((player) => {
                  const predictions = Number(
                    player.total_predictions || 0
                  );
                  const correct = Number(
                    player.correct_predictions || 0
                  );
                  const points = Number(player.total_points || 0);

                  const accuracy = predictions > 0
                    ? Math.round((correct / predictions) * 100)
                    : 0;

                  const isCurrentUser =
                    Number(player.user_id) === Number(currentUser?.id);

                  return (
                    <tr
                      key={player.user_id}
                      className={isCurrentUser ? "my-rank-row" : ""}
                    >
                      <td>{getRank(player.rank)}</td>

                      <td>
                        <div className="player-info">
                          <div className="player-avatar">
                            {(player.name || "U")
                              .charAt(0)
                              .toUpperCase()}
                          </div>

                          <div>
                            <strong>
                              {player.name || "Player"}
                              {isCurrentUser ? " (You)" : ""}
                            </strong>
                            <p>
                              {isCurrentUser
                                ? "Your Profile"
                                : "MatchPulse Player"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td>{points.toLocaleString()}</td>
                      <td>{predictions}</td>
                      <td>{correct}</td>
                      <td>{accuracy}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default Leaderboard;
