
import React, { useEffect, useState, useCallback } from "react";
import API from "../services/api";
import liveSocket from "../socketConnection/liveSocket";
import "./Predictions.css";
import {
  Target,
  Trophy,
  CheckCircle,
  Clock,
  Activity,
  RefreshCw,
  Lock
} from "lucide-react";

const RUN_BUCKETS = [
  { id: 1, label: "0–3 Runs", range: "0 to 3" },
  { id: 2, label: "4–6 Runs", range: "4 to 6" },
  { id: 3, label: "7–9 Runs", range: "7 to 9" },
  { id: 4, label: "10–12 Runs", range: "10 to 12" },
  { id: 5, label: "13–15 Runs", range: "13 to 15" },
  { id: 6, label: "16–36 Runs", range: "16 to 36" }
];

function getBucketLabel(bucketId) {
  const bucket = RUN_BUCKETS.find(
    (item) => Number(item.id) === Number(bucketId)
  );

  return bucket ? bucket.label : "Not available";
}

function Predictions() {
  const [matches, setMatches] = useState([]);
  const [selectedMatchId, setSelectedMatchId] = useState("");
  const [selectedBucket, setSelectedBucket] = useState("");
  const [predictions, setPredictions] = useState([]);

  const [results, setResults] = useState({
    total_predictions: 0,
    completed_predictions: 0,
    pending_predictions: 0,
    total_points: 0,
    correct_predictions: 0
  });

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Fetch matches, predictions and prediction results
  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        matchResponse,
        predictionResponse,
        resultResponse
      ] = await Promise.all([
        API.get("/api/matches"),
        API.get("/api/predictions/my"),
        API.get("/api/predictions/results")
      ]);

      const matchList = Array.isArray(matchResponse.data)
        ? matchResponse.data
        : matchResponse.data.matches || [];

      const predictionList = Array.isArray(predictionResponse.data)
        ? predictionResponse.data
        : predictionResponse.data.predictions || [];

      const resultData =
        resultResponse.data.results || resultResponse.data;

      setMatches(matchList);
      setPredictions(predictionList);

      setResults({
        total_predictions: Number(resultData.total_predictions || 0),
        completed_predictions: Number(resultData.completed_predictions || 0),
        pending_predictions: Number(resultData.pending_predictions || 0),
        total_points: Number(resultData.total_points || 0),
        correct_predictions: Number(resultData.correct_predictions || 0)
      });

      const liveMatch = matchList.find((match) =>
        ["live", "in progress", "ongoing"].includes(
          String(match.status).toLowerCase()
        )
      );

      setSelectedMatchId((previous) => {
        const existingMatch = matchList.find(
          (match) => String(match.id) === String(previous)
        );

        if (
          existingMatch &&
          ["live", "in progress", "ongoing"].includes(
            String(existingMatch.status).toLowerCase()
          )
        ) {
          return previous;
        }

        return liveMatch ? String(liveMatch.id) : "";
      });

    } catch (err) {
      console.error("Predictions Fetch Error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load prediction data. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial fetch and live match updates
  useEffect(() => {
    fetchData();

    const handleMatchUpdate = (updatedMatch) => {
      const updatedId = updatedMatch.matchId ?? updatedMatch.id;

      setMatches((previous) =>
        previous.map((match) =>
          String(match.id) === String(updatedId)
            ? { ...match, ...updatedMatch }
            : match
        )
      );
    };

    liveSocket.on("match:update", handleMatchUpdate);

    return () => {
      liveSocket.off("match:update", handleMatchUpdate);
    };
  }, [fetchData]);

  const liveMatches = matches.filter((match) =>
    ["live", "in progress", "ongoing"].includes(
      String(match.status).toLowerCase()
    )
  );

  const selectedMatch = liveMatches.find(
    (match) => String(match.id) === String(selectedMatchId)
  );

  const currentOver = selectedMatch
    ? Number(selectedMatch.overs || 0)
    : 0;

  const currentBalls = selectedMatch
    ? Number(selectedMatch.balls || 0)
    : 0;

  const nextOver = currentOver + 1;

  const isLive = Boolean(selectedMatch);

  const existingPrediction = selectedMatch
    ? predictions.find(
        (prediction) =>
          String(prediction.match_id) === String(selectedMatch.id) &&
          Number(prediction.innings) === Number(selectedMatch.innings || 1) &&
          Number(prediction.over_number) === nextOver
      )
    : null;

  const overStarted = currentBalls > 0;

  const predictionLocked = overStarted || Boolean(existingPrediction);

  // Submit prediction
  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!selectedMatch) {
      setError("Please select a live match.");
      return;
    }

    if (!selectedBucket) {
      setError("Please select a runs bucket.");
      return;
    }

    if (predictionLocked) {
      setError(
        "Prediction is locked. You can predict only before the over starts."
      );
      return;
    }

    try {
      setSubmitting(true);

      const response = await API.post("/api/predictions", {
        match_id: selectedMatch.id,
        innings: Number(selectedMatch.innings || 1),
        over_number: nextOver,
        predicted_bucket: Number(selectedBucket)
      });

      setSuccess(
        response.data.message ||
        "Your prediction was submitted successfully!"
      );

      setSelectedBucket("");

      await fetchData();

    } catch (err) {
      console.error("Prediction Submit Error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to submit prediction. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const accuracy =
    results.completed_predictions > 0
      ? Math.round(
          (results.correct_predictions /
            results.completed_predictions) * 100
        )
      : 0;

  const stats = [
    {
      title: "Total Predictions",
      value: results.total_predictions,
      subtitle: "Your submitted predictions",
      icon: Target,
      color: "purple"
    },
    {
      title: "Correct Predictions",
      value: results.correct_predictions,
      subtitle: "Correct predictions",
      icon: CheckCircle,
      color: "green"
    },
    {
      title: "Accuracy",
      value: `${accuracy}%`,
      subtitle: "Completed prediction accuracy",
      icon: Activity,
      color: "blue"
    },
    {
      title: "Total Points",
      value: results.total_points,
      subtitle: "Your earned points",
      icon: Trophy,
      color: "gold"
    }
  ];

  return (
    <div className="predictions-page">

      <div className="welcome-section">
        <div>
          <h1>Cricket Predictions 🎯</h1>
          <p>
            Predict next-over runs and earn points with your cricket knowledge.
          </p>
        </div>

        <span className="live-badge">
          ● {liveMatches.length} LIVE MATCHES
        </span>
      </div>

      {/* Prediction Statistics */}
      <section
        className="prediction-stats-section"
        aria-busy={loading}
      >
        <div className="section-heading">
          <h2>Prediction Overview</h2>
        </div>

        <div className="prediction-stats">
          {stats.map((stat) => {
            const Icon = stat.icon;

            return (
              <div className="stat-card" key={stat.title}>
                <div className={`prediction-stat-icon ${stat.color}`}>
                  <Icon size={22} />
                </div>

                <span>{stat.title}</span>
                <h2>{loading ? "—" : stat.value}</h2>
                <p>{stat.subtitle}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Prediction Form */}
      <section className="prediction-form-card">

        <div className="prediction-heading">
          <div>
            <span className="dashboard-overline">
              MAKE YOUR MOVE
            </span>

            <h2>Predict Next Over Runs</h2>

            <p className="prediction-subtitle">
              Select a live match and predict its next over score.
            </p>
          </div>

          <div className="prediction-heading-icon">
            <Target size={28} />
          </div>
        </div>

        {/* Error State with Retry */}
        {error && (
          <div className="prediction-error" role="alert">
            <p>{error}</p>

            {!submitting && (
              <button
                type="button"
                className="submit-prediction-btn"
                onClick={fetchData}
                disabled={loading}
                aria-label="Retry loading prediction data"
              >
                <RefreshCw size={16} />
                Retry Loading
              </button>
            )}
          </div>
        )}

        {/* Success Message */}
        {success && (
          <div
            className="prediction-success"
            role="status"
            aria-live="polite"
          >
            {success}
          </div>
        )}

        {/* Loading, Empty or Form */}
        {loading ? (
          <div
            className="empty-predictions"
            role="status"
            aria-live="polite"
          >
            <RefreshCw size={30} className="loading-icon" />
            <h3>Loading Live Matches...</h3>
            <p>Fetching available cricket matches.</p>
          </div>
        ) : liveMatches.length === 0 ? (
          <div className="empty-predictions">
            <Activity size={30} />
            <h3>No Live Matches Available</h3>

            <p>
              Predictions will become available when a match goes live.
            </p>

            <button
              type="button"
              className="submit-prediction-btn"
              onClick={fetchData}
              disabled={loading}
            >
              <RefreshCw size={16} />
              Refresh Matches
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} aria-label="Cricket prediction form">

            <div className="prediction-field">
              <label htmlFor="prediction-match">
                Select Live Match
              </label>

              <select
                id="prediction-match"
                value={selectedMatchId}
                onChange={(event) => {
                  setSelectedMatchId(event.target.value);
                  setSelectedBucket("");
                  setError("");
                  setSuccess("");
                }}
                required
              >
                <option value="">Select a live match</option>

                {liveMatches.map((match) => (
                  <option key={match.id} value={match.id}>
                    {match.team1} vs {match.team2}
                  </option>
                ))}
              </select>
            </div>

            {selectedMatch && (
              <>
                <div className="prediction-match-info">

                  <div className="prediction-match-header">
                    <span className="live-badge">
                      ● LIVE MATCH
                    </span>

                    <span>
                      Innings {selectedMatch.innings || 1}
                    </span>
                  </div>

                  <div className="prediction-teams">
                    <h3>{selectedMatch.team1}</h3>
                    <span>VS</span>
                    <h3>{selectedMatch.team2}</h3>
                  </div>

                  <div className="prediction-score-grid">

                    <div>
                      <span>Current Score</span>
                      <h2>
                        {selectedMatch.score || 0}/
                        {selectedMatch.wickets || 0}
                      </h2>
                    </div>

                    <div>
                      <span>Current Overs</span>
                      <h2>
                        {selectedMatch.overs || 0}.
                        {selectedMatch.balls || 0}
                      </h2>
                    </div>

                    <div>
                      <span>Next Over</span>
                      <h2>{nextOver}</h2>
                    </div>

                  </div>

                  <p className="prediction-commentary">
                    {selectedMatch.commentary || "Match in progress"}
                  </p>

                </div>

                <div className="prediction-field">
                  <label>
                    Select Predicted Runs Bucket
                  </label>

                  <div className="prediction-bucket-grid">
                    {RUN_BUCKETS.map((bucket) => (
                      <button
                        key={bucket.id}
                        type="button"
                        className={`prediction-bucket-option ${
                          Number(selectedBucket) === bucket.id
                            ? "selected"
                            : ""
                        }`}
                        onClick={() => {
                          setSelectedBucket(String(bucket.id));
                          setError("");
                        }}
                        disabled={predictionLocked || submitting}
                        aria-pressed={
                          Number(selectedBucket) === bucket.id
                        }
                      >
                        <strong>{bucket.label}</strong>
                        <small>{bucket.range}</small>
                      </button>
                    ))}
                  </div>

                  <small>
                    Predict the total runs scored in over {nextOver}.
                  </small>
                </div>

                {predictionLocked && (
                  <div className="prediction-error" role="status">
                    <Lock size={16} />
                    {" "}
                    {existingPrediction
                      ? `You already submitted a prediction for over ${nextOver}.`
                      : `Over ${nextOver} has already started. Predictions are locked.`}
                  </div>
                )}

                <button
                  type="submit"
                  className="submit-prediction-btn"
                  disabled={
                    !isLive ||
                    submitting ||
                    predictionLocked ||
                    !selectedBucket
                  }
                  aria-busy={submitting}
                >
                  {submitting
                    ? "Submitting Prediction..."
                    : predictionLocked
                      ? "Prediction Locked"
                      : "Submit Prediction"}
                </button>
              </>
            )}

          </form>
        )}

      </section>

      {/* Prediction History */}
      <section
        className="matches-section prediction-history-section"
        aria-busy={loading}
      >

        <div className="section-heading">
          <div>
            <span className="dashboard-overline">
              YOUR PERFORMANCE
            </span>

            <h2>My Predictions</h2>
          </div>

          <span>
            {loading ? "Loading..." : `${predictions.length} Submitted`}
          </span>
        </div>

        {loading ? (
          <div
            className="empty-predictions"
            role="status"
            aria-live="polite"
          >
            <RefreshCw size={30} className="loading-icon" />
            <h3>Loading Your Predictions...</h3>
            <p>Fetching your prediction history.</p>
          </div>
        ) : predictions.length === 0 ? (
          <div className="empty-predictions">
            <Target size={30} />
            <h3>No Predictions Yet</h3>
            <p>Your submitted predictions will appear here.</p>
          </div>
        ) : (
          <div className="matches-grid">

            {predictions.map((prediction) => {
              const completed =
                String(prediction.status).toLowerCase() === "completed";

              const bucketLabel = prediction.predicted_bucket
                ? getBucketLabel(prediction.predicted_bucket)
                : `${prediction.predicted_runs} Runs`;

              return (
                <div
                  className="match-card prediction-history-card"
                  key={prediction.id}
                >

                  <div className="match-card-header">
                    <span>INNINGS {prediction.innings}</span>

                    <span
                      className={
                        completed
                          ? "completed-badge"
                          : "pending-badge"
                      }
                    >
                      {prediction.status || "Pending"}
                    </span>
                  </div>

                  <h3>
                    {prediction.team1 || "Team 1"} vs{" "}
                    {prediction.team2 || "Team 2"}
                  </h3>

                  <div className="prediction-history-details">

                    <p>
                      <span>Over</span>
                      <strong>{prediction.over_number}</strong>
                    </p>

                    <p>
                      <span>Predicted Bucket</span>
                      <strong>{bucketLabel}</strong>
                    </p>

                    <p>
                      <span>Actual Runs</span>
                      <strong>
                        {prediction.actual_runs !== null &&
                        prediction.actual_runs !== undefined
                          ? prediction.actual_runs
                          : "Pending"}
                      </strong>
                    </p>

                    <p>
                      <span>Points</span>
                      <strong>{prediction.points || 0}</strong>
                    </p>

                  </div>

                  <div className="prediction-history-footer">
                    {completed ? (
                      <CheckCircle size={17} />
                    ) : (
                      <Clock size={17} />
                    )}

                    {completed
                      ? "Prediction settled"
                      : "Waiting for over result"}
                  </div>

                </div>
              );
            })}

          </div>
        )}

      </section>

    </div>
  );
}

export default Predictions;
