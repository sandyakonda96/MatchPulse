
import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Radio,
  RefreshCw,
  Wifi,
  WifiOff
} from "lucide-react";

import liveSocket from "../socketConnection/liveSocket";
import API from "../services/api";
import "./LiveMatches.css";

const formatMatchData = (data) => {
  let recentBalls = data.recentBalls ?? data.recent_balls ?? [];

  if (typeof recentBalls === "string") {
    try {
      recentBalls = JSON.parse(recentBalls);
    } catch {
      recentBalls = [];
    }
  }

  return {
    matchId: data.matchId ?? data.id,
    id: data.id ?? data.matchId,
    team1: data.team1 || "Team 1",
    team2: data.team2 || "Team 2",
    battingTeam: data.battingTeam || data.batting_team || data.team1,
    bowlingTeam: data.bowlingTeam || data.bowling_team || data.team2,
    score: Number(data.score ?? 0),
    wickets: Number(data.wickets ?? 0),
    overs: Number(data.overs ?? 0),
    balls: Number(data.balls ?? 0),
    innings: Number(data.innings ?? 1),
    status: data.status || "LIVE",
    recentBalls: Array.isArray(recentBalls) ? recentBalls : [],
    commentary: data.commentary || "Match is starting!"
  };
};

function LiveMatches() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const activeFilter = searchParams.get("filter") || "live";

  const socketUpdateReceived = useRef(false);

  const [matches, setMatches] = useState([]);
  const [connected, setConnected] = useState(liveSocket.connected);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isMounted = true;

    const handleConnect = () => setConnected(true);
    const handleDisconnect = () => setConnected(false);
    const handleConnectError = () => setConnected(false);

    const handleMatchUpdate = (data) => {
      const updatedMatch = formatMatchData(data);

      socketUpdateReceived.current = true;

      setMatches((previousMatches) => {
        const exists = previousMatches.some(
          (item) => String(item.id) === String(updatedMatch.id)
        );

        if (exists) {
          return previousMatches.map((item) =>
            String(item.id) === String(updatedMatch.id)
              ? { ...item, ...updatedMatch }
              : item
          );
        }

        return [...previousMatches, updatedMatch];
      });
    };

    liveSocket.on("connect", handleConnect);
    liveSocket.on("disconnect", handleDisconnect);
    liveSocket.on("connect_error", handleConnectError);
    liveSocket.on("match:update", handleMatchUpdate);

    const fetchMatches = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await API.get("/api/matches");

        if (!isMounted) return;

        const data = Array.isArray(response.data)
          ? response.data
          : response.data.matches || [];

        const formattedMatches = data.map(formatMatchData);

        setMatches((previousMatches) => {
          if (!socketUpdateReceived.current) {
            return formattedMatches;
          }

          return formattedMatches.map((item) => {
            const socketMatch = previousMatches.find(
              (old) => String(old.id) === String(item.id)
            );

            return socketMatch
              ? { ...item, ...socketMatch }
              : item;
          });
        });
      } catch (err) {
        console.error("Fetch Matches Error:", err);

        if (isMounted) {
          setError(
            err.response?.data?.message ||
            "Unable to fetch matches. Please try again."
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    if (liveSocket.latestMatchData) {
      const cachedMatch = formatMatchData(liveSocket.latestMatchData);

      setMatches((previous) => {
        const exists = previous.some(
          (item) => String(item.id) === String(cachedMatch.id)
        );

        return exists
          ? previous.map((item) =>
              String(item.id) === String(cachedMatch.id)
                ? { ...item, ...cachedMatch }
                : item
            )
          : [...previous, cachedMatch];
      });

      socketUpdateReceived.current = true;
    }

    fetchMatches();

    return () => {
      isMounted = false;

      liveSocket.off("connect", handleConnect);
      liveSocket.off("disconnect", handleDisconnect);
      liveSocket.off("connect_error", handleConnectError);
      liveSocket.off("match:update", handleMatchUpdate);
    };
  }, []);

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
    (item) => getStatus(item.status) === "live"
  );

  const upcomingMatches = matches.filter(
    (item) => getStatus(item.status) === "upcoming"
  );

  const completedMatches = matches.filter(
    (item) => getStatus(item.status) === "completed"
  );

  const visibleMatches =
    activeFilter === "upcoming"
      ? upcomingMatches
      : activeFilter === "completed"
      ? completedMatches
      : liveMatches;

  const changeFilter = (filter) => {
    setSearchParams({ filter });
  };

  const openMatch = (id) => {
    navigate(`/match/${id}`);
  };

  const handleCardKeyDown = (event, id) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openMatch(id);
    }
  };

  const renderLiveCard = (match) => (
    <article
      className="match-card live-match-card"
      key={match.id}
      onClick={() => openMatch(match.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => handleCardKeyDown(event, match.id)}
    >
      <div className="live-card-top">
        <span className="live-card-category">
          <Activity size={14} />
          INTERNATIONAL CRICKET
        </span>

        <span className="live-status-badge">
          <span className="live-status-dot"></span>
          LIVE
        </span>
      </div>

      <div className="live-score-area">
        <div className="live-team-details">
          <div className="live-team-heading">
            <span className="batting-indicator"></span>
            <h3>{match.battingTeam}</h3>
          </div>
          <span className="live-team-role">Batting</span>
        </div>

        <div className="live-main-score">
          <strong>{match.score}/{match.wickets}</strong>
          <span>
            {match.overs}.{match.balls} Overs
          </span>
        </div>
      </div>

      <div className="live-score-divider"></div>

      <div className="live-score-area second-team">
        <div className="live-team-details">
          <h3>{match.bowlingTeam}</h3>
          <span className="live-team-role">Bowling</span>
        </div>

        <div className="live-main-score second-score">
          <strong>—</strong>
          <span>Yet to bat</span>
        </div>
      </div>

      <div className="live-match-meta">
        <span>
          <Radio size={14} />
          Innings {match.innings}
        </span>
        <span>
          <Clock3 size={14} />
          {match.overs}.{match.balls} Overs
        </span>
      </div>

      <div className="live-commentary">
        <span className="commentary-label">LATEST UPDATE</span>
        <p>{match.commentary}</p>
      </div>

      <div className="live-balls-area">
        <span className="recent-balls-title">RECENT BALLS</span>

        <div className="live-ball-list">
          {match.recentBalls.length > 0 ? (
            match.recentBalls.slice(-6).map((ball, index) => {
              const ballValue =
                typeof ball === "object"
                  ? ball.value ?? ball.ball ?? ball.runs ?? "-"
                  : ball;

              const value = String(ballValue).toUpperCase();

              let ballClass = "";

              if (value === "W") {
                ballClass = "wicket";
              } else if (value === "4") {
                ballClass = "four";
              } else if (value === "6") {
                ballClass = "six";
              } else if (value === "0" || value === "DOT") {
                ballClass = "dot";
              }

              return (
                <span
                  key={`${index}-${value}`}
                  className={`live-ball ${ballClass}`}
                >
                  {value}
                </span>
              );
            })
          ) : (
            <span className="no-balls-text">
              Waiting for first ball
            </span>
          )}
        </div>
      </div>

      <div className="live-card-footer">
        <span>View Match Details</span>
        <ChevronRight size={18} />
      </div>
    </article>
  );

  const renderOtherCard = (match) => {
    const isCompleted = activeFilter === "completed";

    return (
      <article
        className="match-card other-match-card"
        key={match.id}
        onClick={() => openMatch(match.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => handleCardKeyDown(event, match.id)}
      >
        <div className="other-card-top">
          <span className="other-card-category">CRICKET MATCH</span>

          <span
            className={
              isCompleted
                ? "other-status-badge completed"
                : "other-status-badge upcoming"
            }
          >
            {isCompleted ? "COMPLETED" : "UPCOMING"}
          </span>
        </div>

        <div className="other-teams">
          <div className="other-team">
            <span className="other-team-initial">
              {(match.team1 || "T1").slice(0, 3).toUpperCase()}
            </span>
            <h3>{match.team1}</h3>
          </div>

          <span className="other-vs">VS</span>

          <div className="other-team">
            <span className="other-team-initial">
              {(match.team2 || "T2").slice(0, 3).toUpperCase()}
            </span>
            <h3>{match.team2}</h3>
          </div>
        </div>

        <div className="other-match-info">
          {isCompleted ? (
            <span>
              <CheckCircle2 size={15} />
              Match completed
            </span>
          ) : (
            <span>
              <CalendarDays size={15} />
              Upcoming fixture
            </span>
          )}
        </div>

        <div className="other-card-footer">
          <span>View Match Details</span>
          <ChevronRight size={18} />
        </div>
      </article>
    );
  };

  const filterTitle =
    activeFilter === "upcoming"
      ? "Upcoming Matches"
      : activeFilter === "completed"
      ? "Completed Matches"
      : "Live Now";

  return (
    <div className="live-page">

      <section className="live-page-hero">
        <div className="live-hero-content">
          <span className="live-hero-eyebrow">
            <Radio size={15} />
            MATCHPULSE MATCH CENTRE
          </span>

          <h1>
            Cricket <span>Match Centre</span>
          </h1>

          <p>
            Follow every ball, track live scores and stay updated
            with all your favourite cricket matches.
          </p>

          <div className="live-hero-status">
            <span className={`connection-indicator ${connected ? "online" : "offline"}`}>
              {connected ? <Wifi size={15} /> : <WifiOff size={15} />}
              {connected ? "Live connection active" : "Reconnecting..."}
            </span>
          </div>
        </div>

        <div className="live-hero-art" aria-hidden="true">
          <div className="live-hero-circle"></div>
          <div className="live-hero-cricket">🏏</div>
        </div>
      </section>

      <section className="matches-section live-centre-section">

        <div className="live-section-heading">
          <div>
            <span className="live-section-eyebrow">ALL THE ACTION</span>
            <h2>Match Centre</h2>
            <p>Choose a category to explore matches.</p>
          </div>

          <div className="total-match-count">
            <span>{matches.length}</span>
            Total Matches
          </div>
        </div>

        <div className="match-filter-tabs">
          <button
            className={activeFilter === "live" ? "active" : ""}
            onClick={() => changeFilter("live")}
          >
            <span className="filter-dot live-dot"></span>
            Live
            <span className="filter-count">{liveMatches.length}</span>
          </button>

          <button
            className={activeFilter === "upcoming" ? "active" : ""}
            onClick={() => changeFilter("upcoming")}
          >
            <CalendarDays size={15} />
            Upcoming
            <span className="filter-count">{upcomingMatches.length}</span>
          </button>

          <button
            className={activeFilter === "completed" ? "active" : ""}
            onClick={() => changeFilter("completed")}
          >
            <CheckCircle2 size={15} />
            Completed
            <span className="filter-count">{completedMatches.length}</span>
          </button>
        </div>

        <div className="live-results-heading">
          <h3>{filterTitle}</h3>
          <span>{visibleMatches.length} matches</span>
        </div>

        {loading ? (
          <div className="live-state-card">
            <RefreshCw size={26} className="loading-icon" />
            <h3>Loading Matches</h3>
            <p>Fetching the latest match information...</p>
          </div>
        ) : error ? (
          <div className="live-state-card error-state">
            <Activity size={28} />
            <h3>Unable to Load Matches</h3>
            <p>{error}</p>
            <button onClick={() => window.location.reload()}>
              Try Again
            </button>
          </div>
        ) : visibleMatches.length > 0 ? (
          <div className="matches-grid live-matches-grid">
            {visibleMatches.map((match) =>
              activeFilter === "live"
                ? renderLiveCard(match)
                : renderOtherCard(match)
            )}
          </div>
        ) : (
          <div className="live-state-card empty-state">
            {activeFilter === "live" ? (
              <Radio size={30} />
            ) : activeFilter === "upcoming" ? (
              <CalendarDays size={30} />
            ) : (
              <CheckCircle2 size={30} />
            )}

            <h3>
              {activeFilter === "live"
                ? "No Live Matches"
                : activeFilter === "upcoming"
                ? "No Upcoming Matches"
                : "No Completed Matches"}
            </h3>

            <p>
              Matches in this category will appear here when available.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

export default LiveMatches;
