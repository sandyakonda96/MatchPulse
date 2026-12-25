
import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import MatchCard from "../components/MatchCard";
import "./Dashboard.css";

import {
  Activity,
  CalendarDays,
  Target,
  Trophy,
  Sparkles,
  ArrowUpRight,
  RefreshCw
} from "lucide-react";

import API from "../services/api";
import liveSocket from "../socketConnection/liveSocket";

function Dashboard() {
  const navigate = useNavigate();

  const [matches, setMatches] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  let currentUser = null;

  try {
    currentUser = JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    currentUser = null;
  }

  // Safely read array data from API responses
  const getArrayData = (data, key) => {
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data[key])) return data[key];
    return [];
  };

  // Fetch dashboard sections independently
  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const requests = await Promise.allSettled([
        API.get("/api/matches", { timeout: 10000 }),
        API.get("/api/predictions/my", { timeout: 10000 }),
        API.get("/api/predictions/leaderboard", { timeout: 10000 })
      ]);

      let hasError = false;

      // Matches
      if (requests[0].status === "fulfilled") {
        setMatches(
          getArrayData(requests[0].value.data, "matches")
        );
      } else {
        console.error("Matches API Error:", requests[0].reason);
        hasError = true;
      }

      // My predictions
      if (requests[1].status === "fulfilled") {
        setPredictions(
          getArrayData(requests[1].value.data, "predictions")
        );
      } else {
        console.error("Predictions API Error:", requests[1].reason);
        hasError = true;
      }

      // Leaderboard
      if (requests[2].status === "fulfilled") {
        setLeaderboard(
          getArrayData(requests[2].value.data, "leaderboard")
        );
      } else {
        console.error("Leaderboard API Error:", requests[2].reason);
        hasError = true;
      }

      if (hasError) {
        setError(
          "Some dashboard information could not be loaded. Please try again."
        );
      }
    } catch (err) {
      console.error("Dashboard Error:", err);
      setError("Unable to load dashboard information. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();

    const handleMatchUpdate = (updatedMatch) => {
      if (!updatedMatch) return;

      const updatedId = updatedMatch.matchId ?? updatedMatch.id;

      if (updatedId == null) return;

      setMatches((previousMatches) =>
        previousMatches.map((match) =>
          String(match.id) === String(updatedId)
            ? {
                ...match,
                ...updatedMatch,
                id: match.id
              }
            : match
        )
      );
    };

    liveSocket.on("match:update", handleMatchUpdate);

    return () => {
      liveSocket.off("match:update", handleMatchUpdate);
    };
  }, [fetchDashboardData]);

  // Match status
  const getStatus = (status) => {
    const value = String(status || "").toLowerCase();

    if (["live", "in progress", "ongoing"].includes(value)) {
      return "live";
    }

    if (["completed", "finished", "result"].includes(value)) {
      return "completed";
    }

    return "upcoming";
  };

  const liveMatches = matches.filter(
    (match) => getStatus(match.status) === "live"
  );

  const upcomingMatches = matches.filter(
    (match) => getStatus(match.status) === "upcoming"
  );

  const completedMatches = matches.filter(
    (match) => getStatus(match.status) === "completed"
  );

  // Current user's leaderboard rank
  const myLeaderboardEntry = leaderboard.find(
    (item) =>
      String(item.user_id ?? item.id) === String(currentUser?.id) ||
      String(item.userId) === String(currentUser?.id)
  );

  const myRank = myLeaderboardEntry
    ? `#${leaderboard.indexOf(myLeaderboardEntry) + 1}`
    : "-";

  // Dashboard statistics
  const stats = [
    {
      title: "Live Matches",
      value: liveMatches.length,
      subtitle: "Matches happening now",
      icon: Activity,
      color: "green",
      path: "/live-matches?filter=live"
    },
    {
      title: "Upcoming Matches",
      value: upcomingMatches.length,
      subtitle: "Scheduled fixtures",
      icon: CalendarDays,
      color: "blue",
      path: "/live-matches?filter=upcoming"
    },
    {
      title: "My Predictions",
      value: predictions.length,
      subtitle: "Predictions submitted",
      icon: Target,
      color: "purple",
      path: "/predictions"
    },
    {
      title: "Leaderboard Rank",
      value: myRank,
      subtitle: "Your current position",
      icon: Trophy,
      color: "gold",
      path: "/leaderboard"
    }
  ];

  // Featured matches
  const featuredMatches = [...liveMatches, ...upcomingMatches]
    .slice(0, 3)
    .map((match) => {
      const status = getStatus(match.status);
      const battingTeam = match.batting_team || match.battingTeam;

      return {
        id: match.id,
        tournament: "MATCHPULSE CRICKET",
        status: status === "live" ? "LIVE" : "UPCOMING",

        team1: {
          name: match.team1 || "Team 1",
          short: (match.team1 || "T1").slice(0, 3).toUpperCase(),
          score:
            status === "live" &&
            String(battingTeam) === String(match.team1)
              ? `${match.score ?? 0}/${match.wickets ?? 0} (${match.overs ?? 0}.${match.balls ?? 0})`
              : ""
        },

        team2: {
          name: match.team2 || "Team 2",
          short: (match.team2 || "T2").slice(0, 3).toUpperCase(),
          score:
            status === "live" &&
            String(battingTeam) === String(match.team2)
              ? `${match.score ?? 0}/${match.wickets ?? 0} (${match.overs ?? 0}.${match.balls ?? 0})`
              : status === "live"
              ? "Yet to bat"
              : ""
        },

        description:
          status === "live"
            ? match.commentary || "Match in progress"
            : match.status || "Upcoming match"
      };
    });

  return (
    <div className="dashboard-page">

      {/* HERO */}
      <section className="dashboard-hero">
        <div className="dashboard-hero-content">
          <div className="dashboard-eyebrow">
            <Sparkles size={15} aria-hidden="true" />
            YOUR CRICKET HUB
          </div>

          <h1>
            Welcome to <span>MatchPulse</span>
          </h1>

          <p>
            Every ball matters. Stay updated with live scores,
            match insights and exciting cricket action.
          </p>

          <div className="dashboard-hero-note">
            <span className="hero-live-dot" aria-hidden="true"></span>
            Your match day starts here
          </div>
        </div>

        <div className="dashboard-hero-art" aria-hidden="true">
          <div className="hero-circle hero-circle-one"></div>
          <div className="hero-circle hero-circle-two"></div>
          <div className="hero-cricket-icon">🏏</div>
          <div className="hero-star">✦</div>
        </div>
      </section>

      {/* DASHBOARD STATISTICS */}
      <section
        className="dashboard-stats-section"
        aria-labelledby="dashboard-stats-title"
      >
        <div className="dashboard-section-heading">
          <div>
            <span className="dashboard-overline">MATCH OVERVIEW</span>
            <h2 id="dashboard-stats-title">Your Dashboard</h2>
          </div>

          <span className="dashboard-today-label">
            Season Highlights
          </span>
        </div>

        {loading ? (
          <div
            className="dashboard-loading"
            role="status"
            aria-live="polite"
          >
            <RefreshCw size={20} aria-hidden="true" />
            Loading dashboard statistics...
          </div>
        ) : (
          <div className="dashboard-stats-grid">
            {stats.map((stat) => {
              const Icon = stat.icon;

              return (
                <button
                  type="button"
                  className="dashboard-stat-card"
                  key={stat.title}
                  aria-label={`${stat.title}: ${stat.value}. ${stat.subtitle}. Open section.`}
                  onClick={() => navigate(stat.path)}
                >
                  <div
                    className={`dashboard-stat-icon ${stat.color}`}
                    aria-hidden="true"
                  >
                    <Icon size={22} />
                  </div>

                  <div className="dashboard-stat-info">
                    <p>{stat.title}</p>
                    <h3>{stat.value}</h3>
                    <span>{stat.subtitle}</span>
                  </div>

                  <ArrowUpRight
                    className="dashboard-stat-arrow"
                    size={18}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* MATCH SUMMARY */}
      <section
        className="dashboard-stats-section"
        aria-labelledby="match-summary-title"
      >
        <div className="dashboard-section-heading">
          <div>
            <span className="dashboard-overline">
              CRICKET ACTIVITY
            </span>
            <h2 id="match-summary-title">Match Summary</h2>
          </div>
        </div>

        <div className="dashboard-stats-grid">
          <div className="dashboard-stat-card">
            <div className="dashboard-stat-icon green" aria-hidden="true">
              <Activity size={22} />
            </div>

            <div className="dashboard-stat-info">
              <p>Total Matches</p>
              <h3>{loading ? "..." : matches.length}</h3>
              <span>Available matches</span>
            </div>
          </div>

          <div className="dashboard-stat-card">
            <div className="dashboard-stat-icon blue" aria-hidden="true">
              <CalendarDays size={22} />
            </div>

            <div className="dashboard-stat-info">
              <p>Completed Matches</p>
              <h3>{loading ? "..." : completedMatches.length}</h3>
              <span>Finished matches</span>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED MATCHES */}
      <section
        className="dashboard-featured-section"
        aria-labelledby="featured-matches-title"
      >
        <div className="dashboard-section-heading">
          <div>
            <span className="dashboard-overline">
              DON'T MISS THE ACTION
            </span>
            <h2 id="featured-matches-title">Featured Matches</h2>
          </div>

          <span className="dashboard-match-count">
            {featuredMatches.length} Matches
          </span>
        </div>

        {error && (
          <div
            className="dashboard-error"
            role="alert"
            aria-live="assertive"
          >
            <p>{error}</p>

            <button
              type="button"
              onClick={fetchDashboardData}
              disabled={loading}
            >
              {loading ? "Retrying..." : "Try Again"}
            </button>
          </div>
        )}

        {loading ? (
          <div
            className="dashboard-loading"
            role="status"
            aria-live="polite"
          >
            <RefreshCw size={20} aria-hidden="true" />
            Loading matches...
          </div>
        ) : featuredMatches.length > 0 ? (
          <div className="matches-grid dashboard-matches-grid">
            {featuredMatches.map((match) => (
              <MatchCard key={match.id} match={match} />
            ))}
          </div>
        ) : (
          <div className="dashboard-empty" role="status">
            <Activity size={28} aria-hidden="true" />
            <h3>No Matches Available</h3>
            <p>
              New live and upcoming matches will appear here.
            </p>
          </div>
        )}
      </section>

    </div>
  );
}

export default Dashboard;
