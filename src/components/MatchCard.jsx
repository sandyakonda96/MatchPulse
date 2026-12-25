
import React from "react";
import { Clock } from "lucide-react";

const MatchCard = ({ match }) => {
  return (
    <div className="match-card">

      <div className="match-card-header">
        <span>{match.tournament}</span>

        <span className={match.status === "LIVE" ? "live-badge" : "upcoming-badge"}>
          {match.status}
        </span>
      </div>

      <div className="team-row">
        <div className="team-info">
          <div className="team-logo">{match.team1.short}</div>
          <span>{match.team1.name}</span>
        </div>

        <strong>{match.team1.score || "Yet to bat"}</strong>
      </div>

      <div className="team-row">
        <div className="team-info">
          <div className="team-logo">{match.team2.short}</div>
          <span>{match.team2.name}</span>
        </div>

        <strong>{match.team2.score || "Yet to bat"}</strong>
      </div>

      <div className="match-footer">
        <Clock size={15} />
        <span>{match.description}</span>
      </div>

    </div>
  );
};

export default MatchCard;
