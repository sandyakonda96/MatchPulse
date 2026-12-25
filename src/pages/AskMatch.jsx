
import React, { useState, useRef, useEffect } from "react";
import { Send, Bot, Sparkles, User } from "lucide-react";
import liveSocket from "../socketConnection/liveSocket";
import "./AskMatch.css";

const AskMatch = () => {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hello! I'm your MatchPulse AI Assistant. Ask me anything about the match, cricket rules, scores or match predictions."
    }
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    const handleAIReply = (data) => {
      if (!data?.answer) return;

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          text: data.answer
        }
      ]);

      setLoading(false);
      setError("");
    };

    const handleAIError = (data) => {
      setError(data?.message || "Unable to get AI response.");
      setLoading(false);
    };

    const handleConnect = () => {
      setError("");
    };

    const handleDisconnect = () => {
      setError("Connection lost. Please reconnect.");
      setLoading(false);
    };

    liveSocket.on("ai:reply", handleAIReply);
    liveSocket.on("ai:error", handleAIError);
    liveSocket.on("connect", handleConnect);
    liveSocket.on("disconnect", handleDisconnect);

    liveSocket.auth = {
      token: localStorage.getItem("token")
    };

    if (!liveSocket.connected) {
      liveSocket.connect();
    }

    return () => {
      liveSocket.off("ai:reply", handleAIReply);
      liveSocket.off("ai:error", handleAIError);
      liveSocket.off("connect", handleConnect);
      liveSocket.off("disconnect", handleDisconnect);
    };
  }, []);

  const handleAskQuestion = (event) => {
    event.preventDefault();

    const text = question.trim();

    if (!text || loading) return;

    if (!liveSocket.connected) {
      setError("Connection lost. Please wait and try again.");
      return;
    }

    setError("");

    setMessages((previous) => [
      ...previous,
      {
        role: "user",
        text
      }
    ]);

    setQuestion("");
    setLoading(true);

    liveSocket.emit("ai:ask", {
      question: text
    });
  };

  const suggestions = [
    "What is the current match score?",
    "Explain the LBW rule",
    "What is a powerplay?",
    "Give me match commentary"
  ];

  return (
    <div className="ask-match-page">
      <div className="ask-match-header">
        <div>
          <span className="ask-match-eyebrow">
            <Sparkles size={15} /> MATCHPULSE AI
          </span>
          <h2>Ask the Match</h2>
          <p>Your personal cricket assistant. Ask anything about cricket!</p>
        </div>
      </div>

      <div className="ask-match-card">
        <div className="ask-match-chat-header">
          <div className="ask-match-bot-icon">
            <Bot size={24} />
          </div>

          <div>
            <h3>MatchPulse Assistant</h3>
            <span>Cricket knowledge at your fingertips</span>
          </div>

          <span className="ask-match-status">AI Assistant</span>
        </div>

        <div className="ask-match-messages">
          {messages.map((message, index) => (
            <div
              key={index}
              className={`ask-message-row ${message.role}`}
            >
              <div className="ask-message-avatar">
                {message.role === "assistant" ? (
                  <Bot size={18} />
                ) : (
                  <User size={18} />
                )}
              </div>

              <div className="ask-message-bubble">
                {message.text}
              </div>
            </div>
          ))}

          {loading && (
            <div className="ask-message-row assistant">
              <div className="ask-message-avatar">
                <Bot size={18} />
              </div>

              <div className="ask-message-bubble">
                Thinking...
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {messages.length === 1 && (
          <div className="ask-match-suggestions">
            <p>Try asking</p>

            <div>
              {suggestions.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setQuestion(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        )}

        {error && (
          <p className="ask-match-error">{error}</p>
        )}

        <form
          className="ask-match-input"
          onSubmit={handleAskQuestion}
        >
          <input
            type="text"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Ask anything about cricket..."
            disabled={loading}
            maxLength={500}
          />

          <button
            type="submit"
            disabled={!question.trim() || loading}
          >
            <Send size={18} />
            Ask
          </button>
        </form>
      </div>
    </div>
  );
};

export default AskMatch;
