
import React, {
  useState,
  useEffect,
  useCallback,
  useRef
} from "react";

import {
  Send,
  Users,
  MessageCircle,
  Search,
  X
} from "lucide-react";

import API from "../services/api";
import liveSocket from "../socketConnection/liveSocket";
import "./FanChat.css";

const FanChat = () => {
  // CURRENT USER
  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
      return null;
    }
  })();

  const currentUserId = currentUser?.id;

  // STATES
  const [matches, setMatches] = useState([]);
  const [selectedMatchId, setSelectedMatchId] = useState("");

  const [matchSearch, setMatchSearch] = useState("");
  const [showMatchResults, setShowMatchResults] = useState(false);

  const [fanInput, setFanInput] = useState("");
  const [messages, setMessages] = useState([]);

  const [chatError, setChatError] = useState("");

  const [loadingMatches, setLoadingMatches] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);

  const [socketConnected, setSocketConnected] = useState(
    liveSocket.connected
  );

  const messagesEndRef = useRef(null);
  const selectedMatchRef = useRef("");
  const searchWrapperRef = useRef(null);

  // FORMAT MESSAGE
  const formatMessage = useCallback((msg) => {
    const userId = msg.user_id ?? msg.userId;

    return {
      id: msg.id,
      matchId: msg.match_id ?? msg.matchId,
      userId,
      userName: msg.user_name || msg.userName || "User",
      message: msg.message || "",
      time: msg.created_at || msg.createdAt || new Date(),
      own:
        currentUserId != null &&
        String(userId) === String(currentUserId)
    };
  }, [currentUserId]);

  // LOAD MATCHES
  useEffect(() => {
    let isMounted = true;

    const loadMatches = async () => {
      try {
        setLoadingMatches(true);

        const response = await API.get("/api/matches");
        const data = response.data;

        const matchList = Array.isArray(data)
          ? data
          : Array.isArray(data?.matches)
            ? data.matches
            : Array.isArray(data?.data)
              ? data.data
              : [];

        // MAXIMUM 50 MATCHES
        const limitedMatches = matchList.slice(0, 50);

        if (!isMounted) return;

        setMatches(limitedMatches);

        if (limitedMatches.length > 0) {
          setSelectedMatchId(String(limitedMatches[0].id));
        } else {
          setChatError("No matches available for chat.");
        }
      } catch (error) {
        console.error("Load Matches Error:", error);

        if (isMounted) {
          setChatError(
            error.response?.data?.message ||
            "Unable to load matches."
          );
        }
      } finally {
        if (isMounted) {
          setLoadingMatches(false);
        }
      }
    };

    loadMatches();

    return () => {
      isMounted = false;
    };
  }, []);

  // FILTER MATCHES
  const filteredMatches = matches
    .filter((match) => {
      const searchText = matchSearch.trim().toLowerCase();

      if (!searchText) return true;

      const team1 = String(match.team1 || "").toLowerCase();
      const team2 = String(match.team2 || "").toLowerCase();
      const status = String(match.status || "").toLowerCase();

      return (
        team1.includes(searchText) ||
        team2.includes(searchText) ||
        status.includes(searchText) ||
        `${team1} vs ${team2}`.includes(searchText)
      );
    })
    .slice(0, 50);

  // SELECTED MATCH
  const selectedMatch = matches.find(
    (match) => String(match.id) === String(selectedMatchId)
  );

  // CLOSE DROPDOWN ON OUTSIDE CLICK
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        searchWrapperRef.current &&
        !searchWrapperRef.current.contains(event.target)
      ) {
        setShowMatchResults(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  // AUTO SCROLL
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth"
    });
  }, [messages]);

  // SOCKET CONNECTION
  useEffect(() => {
    const handleConnect = () => {
      setSocketConnected(true);
      setChatError("");

      if (selectedMatchRef.current) {
        liveSocket.emit("chat:join", {
          matchId: Number(selectedMatchRef.current)
        });
      }
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
      setChatError("Connection lost. Reconnecting...");
    };

    const handleConnectError = (error) => {
      setSocketConnected(false);
      setChatError(error?.message || "Unable to connect.");
    };

    const handleHistory = (history) => {
      if (Array.isArray(history)) {
        setMessages(history.map(formatMessage));
      }
    };

    const handleNewMessage = (message) => {
      if (
        String(message.match_id ?? message.matchId) !==
        String(selectedMatchRef.current)
      ) {
        return;
      }

      setMessages((previous) => {
        const exists = previous.some(
          (item) =>
            item.id != null &&
            message.id != null &&
            String(item.id) === String(message.id)
        );

        if (exists) return previous;

        return [...previous, formatMessage(message)];
      });
    };

    liveSocket.on("connect", handleConnect);
    liveSocket.on("disconnect", handleDisconnect);
    liveSocket.on("connect_error", handleConnectError);
    liveSocket.on("chat:history", handleHistory);
    liveSocket.on("chat:new-message", handleNewMessage);

    liveSocket.auth = {
      token: localStorage.getItem("token")
    };

    if (!liveSocket.connected) {
      liveSocket.connect();
    } else {
      setSocketConnected(true);
    }

    return () => {
      liveSocket.off("connect", handleConnect);
      liveSocket.off("disconnect", handleDisconnect);
      liveSocket.off("connect_error", handleConnectError);
      liveSocket.off("chat:history", handleHistory);
      liveSocket.off("chat:new-message", handleNewMessage);
    };
  }, [formatMessage]);

  // LOAD SELECTED MATCH CHAT
  useEffect(() => {
    if (!selectedMatchId) return;

    const previousMatchId = selectedMatchRef.current;

    if (previousMatchId && liveSocket.connected) {
      liveSocket.emit("chat:leave", {
        matchId: Number(previousMatchId)
      });
    }

    selectedMatchRef.current = selectedMatchId;

    setMessages([]);
    setChatError("");
    setLoadingMessages(true);

    let isMounted = true;

    const loadChat = async () => {
      try {
        const response = await API.get(
          `/api/chat/${selectedMatchId}/messages`
        );

        if (
          !isMounted ||
          selectedMatchRef.current !== selectedMatchId
        ) {
          return;
        }

        const history = response.data.messages || [];

        setMessages(history.map(formatMessage));

        if (liveSocket.connected) {
          liveSocket.emit("chat:join", {
            matchId: Number(selectedMatchId)
          });
        }
      } catch (error) {
        console.error("Load Chat Error:", error);

        if (
          isMounted &&
          selectedMatchRef.current === selectedMatchId
        ) {
          setChatError(
            error.response?.data?.message ||
            "Unable to load chat messages."
          );
        }
      } finally {
        if (
          isMounted &&
          selectedMatchRef.current === selectedMatchId
        ) {
          setLoadingMessages(false);
        }
      }
    };

    loadChat();

    return () => {
      isMounted = false;
    };
  }, [selectedMatchId, formatMessage]);

  // SELECT MATCH
  const handleSelectMatch = (match) => {
    setSelectedMatchId(String(match.id));
    setMatchSearch("");
    setShowMatchResults(false);
    setChatError("");
    setFanInput("");
  };

  // SEND MESSAGE
  const handleFanMessage = async (event) => {
    event.preventDefault();

    const message = fanInput.trim();

    if (!message || !selectedMatchId || sending) return;

    if (!liveSocket.connected) {
      setChatError("Chat disconnected. Please try again.");
      return;
    }

    try {
      setSending(true);
      setChatError("");

      await API.post(
        `/api/chat/${selectedMatchId}/messages`,
        { message }
      );

      setFanInput("");
    } catch (error) {
      console.error("Send Chat Error:", error);

      const status = error.response?.status;
      const responseMessage = error.response?.data?.message;

      if (status === 422) {
        setChatError(
          responseMessage ||
          "Your message was blocked by content moderation."
        );
      } else if (status === 429) {
        const retryAfter = error.response?.data?.retryAfter;

        setChatError(
          `Message limit reached. Try again in ${retryAfter || 10} seconds.`
        );
      } else {
        setChatError(
          responseMessage ||
          "Unable to send message. Please try again."
        );
      }
    } finally {
      setSending(false);
    }
  };

  // FORMAT TIME
  const formatTime = (time) => {
    if (!time) return "";

    const date = new Date(time);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  // CLEAR SEARCH
  const clearSearch = () => {
    setMatchSearch("");
    setShowMatchResults(true);
  };

  return (
    <div className="fan-chat-page">

      {/* PAGE HEADER */}
      <div className="fan-chat-header">
        <div>
          <span className="fan-header-label">
            MATCHPULSE COMMUNITY
          </span>

          <h2>Fan Community</h2>

          <p>
            Connect with cricket fans and share the excitement.
          </p>
        </div>

        <div
          className={`fan-online-badge ${
            socketConnected ? "connected" : "disconnected"
          }`}
        >
          <span />
          {socketConnected ? "Live Chat" : "Connecting..."}
        </div>
      </div>

      {/* CHAT CARD */}
      <div className="fan-chat-card">

        {/* CHAT TITLE */}
        <div className="fan-chat-title">
          <div className="fan-chat-title-icon">
            <Users size={21} />
          </div>

          <div className="fan-chat-title-info">
            <h3>Match Discussion</h3>

            <p>
              {selectedMatch
                ? `${selectedMatch.team1} vs ${selectedMatch.team2}`
                : "Select a match to start chatting"}
            </p>
          </div>

          {selectedMatch && (
            <span className="fan-selected-match-status">
              {selectedMatch.status || "Match"}
            </span>
          )}
        </div>

        {/* SINGLE SEARCH MATCH INPUT */}
        <div
          className="fan-match-toolbar"
          ref={searchWrapperRef}
        >
          <label htmlFor="fan-match-search">
            SELECT MATCH
          </label>

          <div className="fan-match-search-wrapper">

            <div className="fan-search-input">
              <Search size={19} />

              <input
                id="fan-match-search"
                type="text"
                placeholder="Search team name..."
                value={matchSearch}
                onFocus={() => setShowMatchResults(true)}
                onChange={(event) => {
                  setMatchSearch(event.target.value);
                  setShowMatchResults(true);
                }}
                disabled={loadingMatches}
                autoComplete="off"
              />

              {matchSearch && (
                <button
                  type="button"
                  className="fan-search-clear"
                  onClick={clearSearch}
                  aria-label="Clear search"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {showMatchResults && (
              <div className="fan-match-results">

                {loadingMatches && (
                  <div className="fan-match-no-results">
                    Loading matches...
                  </div>
                )}

                {!loadingMatches && filteredMatches.length === 0 && (
                  <div className="fan-match-no-results">
                    No matches found.
                  </div>
                )}

                {!loadingMatches &&
                  filteredMatches.map((match) => (
                    <button
                      type="button"
                      key={match.id}
                      className={`fan-match-result ${
                        String(selectedMatchId) === String(match.id)
                          ? "active"
                          : ""
                      }`}
                      onClick={() => handleSelectMatch(match)}
                    >
                      <span className="fan-match-result-teams">
                        {match.team1} vs {match.team2}
                      </span>

                      <span className="fan-match-result-status">
                        {match.status || "Match"}
                      </span>
                    </button>
                  ))}

                {!loadingMatches && filteredMatches.length === 50 && (
                  <div className="fan-match-results-footer">
                    Showing maximum 50 matches. Search by team name
                    to narrow your results.
                  </div>
                )}

              </div>
            )}
          </div>

          <div className="fan-match-search-hint">
            {loadingMatches
              ? "Loading available matches..."
              : selectedMatch
                ? `Selected: ${selectedMatch.team1} vs ${selectedMatch.team2}`
                : `${matches.length} matches available`}
          </div>
        </div>

        {/* CHAT MESSAGES */}
        <div className="fan-chat-messages">

          {loadingMessages && (
            <div className="chat-empty">
              <div className="fan-chat-loader" />
              <p>Loading match chat...</p>
            </div>
          )}

          {!loadingMessages && messages.length === 0 && (
            <div className="chat-empty">
              <div className="fan-empty-icon">
                <MessageCircle size={34} />
              </div>

              <p>Welcome to Match Discussion!</p>

              <span>
                Start a conversation with other cricket fans.
              </span>
            </div>
          )}

          {!loadingMessages &&
            messages.map((msg, index) => (
              <div
                key={msg.id ?? index}
                className={`chat-message ${
                  msg.own ? "own-message" : ""
                }`}
              >
                {!msg.own && (
                  <strong className="chat-user-name">
                    {msg.userName}
                  </strong>
                )}

                <div className="chat-message-content">
                  <p>{msg.message}</p>
                </div>

                <span className="chat-message-time">
                  {formatTime(msg.time)}
                </span>
              </div>
            ))}

          <div ref={messagesEndRef} />
        </div>

        {/* ERROR */}
        {chatError && (
          <div className="chat-error">
            {chatError}
          </div>
        )}

        {/* MESSAGE INPUT */}
        <form
          className="fan-chat-input"
          onSubmit={handleFanMessage}
        >
          <input
            type="text"
            placeholder="Write a message..."
            value={fanInput}
            onChange={(event) => {
              setFanInput(event.target.value);
              setChatError("");
            }}
            disabled={
              !socketConnected ||
              !selectedMatchId ||
              loadingMatches
            }
            maxLength={500}
          />

          <button
            type="submit"
            disabled={
              !socketConnected ||
              !selectedMatchId ||
              !fanInput.trim() ||
              sending
            }
          >
            <Send size={18} />
            {sending ? "Sending..." : "Send"}
          </button>
        </form>

      </div>
    </div>
  );
};

export default FanChat;
