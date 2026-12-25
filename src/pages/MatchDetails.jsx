
import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import "./MatchDetails.css";

import {
  ArrowLeft,
  Radio,
  Trophy,
  Activity,
  MessageCircle,
  Wifi,
  WifiOff,
  RefreshCw
} from "lucide-react";

import liveSocket from "../socketConnection/liveSocket";
import API from "../services/api";

function MatchDetails() {
  const { matchId } = useParams();
  const navigate = useNavigate();

  const [match, setMatch] = useState(null);
  const [deliveries, setDeliveries] = useState([]);
  const [connected, setConnected] = useState(liveSocket.connected);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // FORMAT BALL
  const formatBall = (ball) => {
    if (ball === null || ball === undefined) return "";

    if (typeof ball === "object") {
      return String(
        ball.value ??
        ball.result ??
        ball.runs ??
        (ball.wicket ? "W" : "")
      );
    }

    return String(ball);
  };

  // FORMAT MATCH DATA
  const formatMatchData = (data) => {
    let recentBalls = data.recentBalls ?? data.recent_balls ?? [];

    if (typeof recentBalls === "string") {
      try {
        recentBalls = JSON.parse(recentBalls);
      } catch {
        recentBalls = [];
      }
    }

    if (!Array.isArray(recentBalls)) {
      recentBalls = [];
    }

    return {
      matchId: data.matchId ?? data.match_id ?? data.id,

      team1: data.team1 || "Team 1",
      team2: data.team2 || "Team 2",

      battingTeam:
        data.battingTeam ??
        data.batting_team ??
        data.team1,

      bowlingTeam:
        data.bowlingTeam ??
        data.bowling_team ??
        data.team2,

      score: Number(data.score ?? 0),
      wickets: Number(data.wickets ?? 0),
      overs: Number(data.overs ?? 0),
      balls: Number(data.balls ?? 0),
      innings: Number(data.innings ?? 1),

      sequenceNo: Number(
        data.sequenceNo ?? data.sequence_no ?? 0
      ),

      status: String(data.status ?? "UPCOMING").toUpperCase(),

      recentBalls: recentBalls.map(formatBall),

      commentary:
        data.commentary ||
        "Waiting for match updates..."
    };
  };

  // FORMAT DELIVERY FROM DATABASE
  const formatDelivery = (delivery) => {
    const outcome =
      delivery.outcome ??
      (delivery.is_wicket === true || delivery.is_wicket === "true"
        ? "W"
        : delivery.runs ?? "0");

    return {
      sequenceNo: Number(
        delivery.sequence_no ?? delivery.sequenceNo
      ),

      overNumber: Number(
        delivery.over_number ?? delivery.overNumber ?? 0
      ),

      ballNumber: Number(
        delivery.ball_number ?? delivery.ballNumber ?? 0
      ),

      outcome: formatBall(outcome)
    };
  };

  // SYNC COMPLETE HISTORY FROM SOCKET
  const syncDeliveryHistory = () => {
    const history = Array.isArray(liveSocket.deliveryHistory)
      ? liveSocket.deliveryHistory
      : [];

    const formattedHistory = history
      .map(formatDelivery)
      .filter((delivery) =>
        Number.isFinite(delivery.sequenceNo) &&
        delivery.sequenceNo > 0
      );

    const uniqueDeliveries = Array.from(
      new Map(
        formattedHistory.map((delivery) => [
          delivery.sequenceNo,
          delivery
        ])
      ).values()
    ).sort(
      (a, b) => a.sequenceNo - b.sequenceNo
    );

    setDeliveries(uniqueDeliveries);
  };

  // FETCH MATCH DETAILS
  const fetchMatch = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await API.get(`/api/matches/${matchId}`);

      const matchData = response.data.match ?? response.data;

      if (!matchData || !matchData.id) {
        throw new Error("Match not found.");
      }

      setMatch(formatMatchData(matchData));
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load match details."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;

    // LOAD MATCH
    const loadMatch = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await API.get(`/api/matches/${matchId}`);

        if (!isMounted) return;

        const matchData = response.data.match ?? response.data;

        if (!matchData || !matchData.id) {
          setError("Match not found.");
          return;
        }

        setMatch(formatMatchData(matchData));
      } catch (err) {
        if (isMounted) {
          setError(
            err.response?.data?.message ||
            err.message ||
            "Unable to load match details."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    // SOCKET CONNECT
    const handleConnect = () => {
      if (isMounted) {
        setConnected(true);
      }
    };

    // SOCKET DISCONNECT
    const handleDisconnect = () => {
      if (isMounted) {
        setConnected(false);
      }
    };

    // SOCKET ERROR
    const handleConnectError = (err) => {
      console.error("Match Socket Error:", err.message);

      if (isMounted) {
        setConnected(false);
      }
    };

    // RECEIVE LIVE SCOREBOARD
    const handleMatchUpdate = (data) => {
      if (!isMounted || !data) return;

      const updatedMatch = formatMatchData(data);

      if (String(updatedMatch.matchId) !== String(matchId)) {
        return;
      }

      setMatch(updatedMatch);

      // Sync history after socket processes the live update
      if (liveSocket.replayCompleted) {
        syncDeliveryHistory();
      }
    };

    // RECEIVE REPLAYED DELIVERIES
    const handleMatchReplay = (data) => {
      if (!isMounted || !data) return;

      // liveSocket has already merged replay data into history
      syncDeliveryHistory();

      console.log(
        "Replay completed. Total deliveries:",
        liveSocket.deliveryHistory?.length ?? 0
      );
    };

    // REGISTER SOCKET EVENTS
    liveSocket.on("connect", handleConnect);
    liveSocket.on("disconnect", handleDisconnect);
    liveSocket.on("connect_error", handleConnectError);
    liveSocket.on("match:update", handleMatchUpdate);
    liveSocket.on("match:replay", handleMatchReplay);

    // HANDLE ALREADY CONNECTED SOCKET
    if (liveSocket.connected) {
      setConnected(true);

      if (liveSocket.replayCompleted) {
        syncDeliveryHistory();
      } else {
        liveSocket.emit("match:resume", {
          lastSequence: liveSocket.lastSequence
        });
      }
    }

    // SOCKET AUTHENTICATION
    const token = localStorage.getItem("token");

    if (!liveSocket.connected && token) {
      liveSocket.auth = { token };
      liveSocket.connect();
    }

    loadMatch();

    return () => {
      isMounted = false;

      liveSocket.off("connect", handleConnect);
      liveSocket.off("disconnect", handleDisconnect);
      liveSocket.off("connect_error", handleConnectError);
      liveSocket.off("match:update", handleMatchUpdate);
      liveSocket.off("match:replay", handleMatchReplay);
    };
  }, [matchId]);

  // LOADING SCREEN
  if (loading) {
    return (
      <div className="md-page">
        <div className="md-loading-card">
          <div className="md-loader"></div>
          <h2>Loading Match Centre</h2>
          <p>Fetching live match information...</p>
        </div>
      </div>
    );
  }

  // ERROR SCREEN
  if (error || !match) {
    return (
      <div className="md-page">
        <button
          className="md-back-btn"
          onClick={() => navigate("/live-matches")}
        >
          <ArrowLeft size={18} />
          Back to Matches
        </button>

        <div className="md-loading-card">
          <h2>Match Not Found</h2>
          <p>{error || "Match is currently unavailable."}</p>

          <button
            className="md-back-btn"
            onClick={fetchMatch}
          >
            <RefreshCw size={16} />
            Retry
          </button>
        </div>
      </div>
    );
  }

  // MATCH CALCULATIONS
  const overs = `${match.overs}.${match.balls}`;

  const totalOvers =
    Number(match.overs) + Number(match.balls) / 6;

  const runRate =
    totalOvers > 0
      ? (match.score / totalOvers).toFixed(2)
      : "0.00";

  const isLive = match.status === "LIVE";

  const getBallClass = (ball) => {
    if (ball === "W") return "wicket";
    if (ball === "4") return "four";
    if (ball === "6") return "six";
    return "";
  };

  return (
    <div className="md-page">

      {/* TOP HEADER */}
      <div className="md-topbar">
        <button
          className="md-back-btn"
          onClick={() => navigate("/live-matches")}
        >
          <ArrowLeft size={18} />
          <span>All Matches</span>
        </button>

        <div
          className={`md-connection ${
            connected ? "online" : "offline"
          }`}
        >
          {connected ? (
            <Wifi size={15} />
          ) : (
            <WifiOff size={15} />
          )}

          {connected ? "Connected" : "Reconnecting"}
        </div>
      </div>

      {/* MATCH HERO */}
      <section className="md-hero">
        <div className="md-hero-top">
          <div>
            <span className="md-tournament">
              MATCHPULSE LIVE CRICKET
            </span>

            <h1>Match Centre</h1>

            <p>
              Live cricket action. Every ball matters.
            </p>
          </div>

          <span
            className={`md-live-pill ${
              isLive ? "live" : "not-live"
            }`}
          >
            {isLive && (
              <span className="md-live-dot"></span>
            )}

            {match.status}
          </span>
        </div>

        {/* TEAMS AND SCORE */}
        <div className="md-teams">
          <div className="md-team">
            <div className="md-team-icon">🏏</div>
            <h2>{match.battingTeam}</h2>
            <span>Batting</span>
          </div>

          <div className="md-score-area">
            <div className="md-score">
              {match.score}
              <span>/{match.wickets}</span>
            </div>

            <div className="md-overs">
              OVERS {overs}
            </div>

            <div className="md-vs">VS</div>
          </div>

          <div className="md-team">
            <div className="md-team-icon">🏏</div>
            <h2>{match.bowlingTeam}</h2>
            <span>Bowling</span>
          </div>
        </div>

        <div className="md-hero-footer">
          <span>INNINGS {match.innings}</span>
          <span>{match.status}</span>
        </div>
      </section>

      {/* MATCH STATISTICS */}
      <section className="md-stats">
        <div className="md-stat-card">
          <div className="md-stat-icon green">
            <Activity size={20} />
          </div>

          <div>
            <p>Run Rate</p>
            <h3>{runRate}</h3>
          </div>
        </div>

        <div className="md-stat-card">
          <div className="md-stat-icon blue">
            <Trophy size={20} />
          </div>

          <div>
            <p>Wickets</p>
            <h3>{match.wickets}/10</h3>
          </div>
        </div>

        <div className="md-stat-card">
          <div className="md-stat-icon orange">
            <Radio size={20} />
          </div>

          <div>
            <p>Overs</p>
            <h3>{overs}/20</h3>
          </div>
        </div>
      </section>

      {/* LIVE COMMENTARY */}
      <section className="md-content-card">
        <div className="md-section-title">
          <div className="md-title-icon">
            <MessageCircle size={19} />
          </div>

          <div>
            <h2>Live Commentary</h2>
            <p>Latest match update</p>
          </div>

          {isLive && (
            <span className="md-live-small">
              LIVE
            </span>
          )}
        </div>

        <div className="md-commentary">
          <span className="md-commentary-dot"></span>
          <p>{match.commentary}</p>
        </div>
      </section>

      {/* BALL BY BALL */}
      <section className="md-content-card">
        <div className="md-section-title">
          <div className="md-title-icon">
            <Activity size={19} />
          </div>

          <div>
            <h2>Recent Deliveries</h2>
            <p>
              Ball-by-ball match updates
              {` (${deliveries.length} deliveries)`}
            </p>
          </div>
        </div>

        <div className="md-balls">
          {deliveries.length > 0 ? (
            [...deliveries]
              .reverse()
              .map((delivery) => (
                <div
                  key={delivery.sequenceNo}
                  className={`md-ball ${getBallClass(
                    delivery.outcome
                  )}`}
                  title={`Sequence ${delivery.sequenceNo}`}
                >
                  {delivery.outcome}
                </div>
              ))
          ) : match.recentBalls.length > 0 ? (
            [...match.recentBalls]
              .reverse()
              .map((ball, index) => (
                <div
                  key={`${index}-${ball}`}
                  className={`md-ball ${getBallClass(ball)}`}
                >
                  {ball}
                </div>
              ))
          ) : (
            <p className="md-no-balls">
              Waiting for deliveries...
            </p>
          )}
        </div>

        <p className="md-ball-note">
          Latest delivery appears on the right.
        </p>
      </section>

      {/* FOOTER */}
      <div className="md-footer">
        <span>🏏 MATCHPULSE</span>
        <span>Live Cricket Experience</span>
      </div>
    </div>
  );
}

export default MatchDetails;
