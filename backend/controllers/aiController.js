
const pool = require("../config/db");

const normalize = (text) =>
  String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const editDistance = (a, b) => {
  const matrix = Array.from(
    { length: a.length + 1 },
    () => Array(b.length + 1).fill(0)
  );

  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;

      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }

  return matrix[a.length][b.length];
};

const wordMatches = (word, keyword) => {
  if (word === keyword) return true;
  if (word.length < 4 || keyword.length < 4) return false;

  const distance = editDistance(word, keyword);
  const allowedErrors = word.length >= 8 ? 2 : 1;

  return distance <= allowedErrors;
};

const hasKeyword = (question, keywords) => {
  const words = question.split(" ");

  return keywords.some((keyword) => {
    const keywordWords = keyword.split(" ");

    if (keywordWords.length > 1) {
      return question.includes(keyword);
    }

    return words.some((word) => wordMatches(word, keyword));
  });
};

const sendAnswer = (
  res,
  question,
  answer,
  matched = true,
  matchData = null
) => {
  return res.status(200).json({
    success: true,
    question,
    answer,
    matched,
    matchData
  });
};

const askMatch = async (req, res) => {
  try {
    const originalQuestion = String(
      req.body?.question || ""
    ).trim();

    if (!originalQuestion) {
      return res.status(400).json({
        success: false,
        message: "Please enter your question."
      });
    }

    const question = normalize(originalQuestion);

    // 1. GREETINGS
    if (
      /^(h+i+|he+y+|hello+|good morning|good afternoon|good evening)$/.test(
        question
      )
    ) {
      return sendAnswer(
        res,
        originalQuestion,
        "Hello! 👋 Welcome to MatchPulse. I am your cricket assistant. How can I help you today?"
      );
    }

    // 2. HOW ARE YOU
    if (
      question.includes("how are you") ||
      question.includes("how r u") ||
      question.includes("how are u")
    ) {
      return sendAnswer(
        res,
        originalQuestion,
        "I am doing great! 😊 Thanks for asking. I am ready to help you with cricket updates."
      );
    }

    // 3. ASSISTANT NAME
    if (
      question.includes("your name") ||
      question.includes("who are you")
    ) {
      return sendAnswer(
        res,
        originalQuestion,
        "I am MatchPulse AI 🤖, your cricket assistant. I can help you with match updates and cricket rules."
      );
    }

    // 4. THANKS
    if (hasKeyword(question, ["thanks", "thank you", "thank"])) {
      return sendAnswer(
        res,
        originalQuestion,
        "You're welcome! 😊 Let me know if you need any more cricket updates."
      );
    }

    // 5. GOODBYE
    if (hasKeyword(question, ["bye", "goodbye"])) {
      return sendAnswer(
        res,
        originalQuestion,
        "Goodbye! 👋 Thanks for chatting with MatchPulse AI. Enjoy the match!"
      );
    }

    // 6. HELP
    if (
      question === "help" ||
      question.includes("what can you do") ||
      question.includes("how can you help")
    ) {
      return sendAnswer(
        res,
        originalQuestion,
        "I can help with live scores, run rate, wickets, overs, batting team, bowling team, recent balls, commentary and cricket rules."
      );
    }

    // 7. CRICKET RULES
    let ruleAnswer = "";

    if (hasKeyword(question, ["lbw"])) {
      ruleAnswer =
        "LBW means Leg Before Wicket. A batter can be given out when the ball hits the body instead of the bat and would have hit the stumps, subject to cricket's LBW rules.";
    } else if (hasKeyword(question, ["powerplay"])) {
      ruleAnswer =
        "Powerplay is a period in limited-overs cricket when fielding restrictions apply. The number of overs and restrictions depend on the match format.";
    } else if (
      hasKeyword(question, ["drs"]) ||
      question.includes("decision review")
    ) {
      ruleAnswer =
        "DRS stands for Decision Review System. It allows teams to challenge certain umpire decisions using available technology.";
    } else if (hasKeyword(question, ["wide"])) {
      ruleAnswer =
        "A wide is an illegal delivery that is too far from the batter to play a normal shot. It gives the batting team an extra run.";
    } else if (
      hasKeyword(question, ["noball"]) ||
      question.includes("no ball")
    ) {
      ruleAnswer =
        "A no-ball is an illegal delivery, for example due to an overstepping front foot. It gives the batting team an extra run and may provide a free hit.";
    } else if (
      hasKeyword(question, ["six", "sixer"]) ||
      question.includes("maximum")
    ) {
      ruleAnswer =
        "A six is scored when the batter hits the ball over the boundary without it bouncing first.";
    } else if (hasKeyword(question, ["four", "boundary"])) {
      ruleAnswer =
        "A four is scored when the ball reaches the boundary after touching the ground inside the field.";
    } else if (hasKeyword(question, ["yorker"])) {
      ruleAnswer =
        "A yorker is a delivery that pitches near the batter's feet, close to the popping crease. It is difficult to play.";
    } else if (hasKeyword(question, ["bouncer"])) {
      ruleAnswer =
        "A bouncer is a short-pitched delivery that rises towards the batter's upper body or head.";
    } else if (hasKeyword(question, ["maiden"])) {
      ruleAnswer =
        "A maiden over is an over in which the bowler concedes no runs, subject to the scoring rules.";
    } else if (hasKeyword(question, ["duck"])) {
      ruleAnswer =
        "A duck means a batter is dismissed without scoring any runs.";
    } else if (
      question.includes("free hit") ||
      question.includes("freehit")
    ) {
      ruleAnswer =
        "A free hit is a delivery on which the batter generally cannot be dismissed in most of the usual ways. It usually follows certain types of no-ball.";
    }

    if (ruleAnswer) {
      return sendAnswer(res, originalQuestion, ruleAnswer);
    }

    // 8. GET SELECTED MATCH
    const requestedMatchId = req.body?.matchId;

    let result;

    if (
      requestedMatchId !== undefined &&
      requestedMatchId !== null &&
      requestedMatchId !== ""
    ) {
      const matchId = Number(requestedMatchId);

      if (!Number.isInteger(matchId) || matchId <= 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid match selection."
        });
      }

      result = await pool.query(
        "SELECT * FROM matches WHERE id = $1",
        [matchId]
      );

      if (result.rows.length === 0) {
        return sendAnswer(
          res,
          originalQuestion,
          "The selected match could not be found. Please select another match.",
          false
        );
      }
    } else {
      result = await pool.query(
        `SELECT *
         FROM matches
         ORDER BY
           CASE
             WHEN LOWER(status) = 'live' THEN 0
             ELSE 1
           END,
           updated_at DESC NULLS LAST,
           id DESC
         LIMIT 1`
      );
    }

    const match = result.rows[0];

    if (!match) {
      return sendAnswer(
        res,
        originalQuestion,
        "There is no match data available right now. You can still ask me about cricket rules.",
        false
      );
    }

    // 9. MATCH INFORMATION
    const status = String(
      match.status || "upcoming"
    ).toLowerCase().trim();

    const team1 = match.team1 || "Team 1";
    const team2 = match.team2 || "Team 2";

    const upcomingStatuses = [
      "upcoming",
      "scheduled",
      "not_started",
      "not started",
      "pending"
    ];

    const completedStatuses = [
      "completed",
      "finished",
      "complete"
    ];

    const isUpcoming = upcomingStatuses.includes(status);
    const isCompleted = completedStatuses.includes(status);

    const score = Number(match.score || 0);
    const wickets = Number(match.wickets || 0);
    const overs = Number(match.overs || 0);
    const balls = Number(match.balls || 0);

    const oversText = `${overs}.${balls}`;
    const totalOvers = overs + balls / 6;

    const runRate =
      totalOvers > 0
        ? (score / totalOvers).toFixed(2)
        : "0.00";

    const battingTeam =
      match.batting_team || "Unknown team";

    const bowlingTeam =
      match.bowling_team || "Unknown team";

    const matchData = {
      matchId: match.id,
      team1,
      team2,
      status,
      score,
      wickets,
      overs: oversText,
      runRate,
      battingTeam,
      bowlingTeam
    };

    // 10. QUESTION DETECTION

    // IMPORTANT: Detect top-scorer questions BEFORE score questions.
    // Batter-wise data is not currently stored in the deliveries table.
    const asksForTopScorer =
      question.includes("top scorer") ||
      question.includes("top run scorer") ||
      question.includes("highest scorer") ||
      question.includes("highest run scorer") ||
      question.includes("most runs") ||
      question.includes("most runs scored") ||
      question.includes("who scored the most") ||
      question.includes("who has scored the most") ||
      question.includes("leading run scorer") ||
      question.includes("best batsman") ||
      question.includes("best batter");

    const asksForScore =
      hasKeyword(question, ["score", "runs", "total"]) ||
      question.includes("how many run") ||
      question.includes("how much scored") ||
      question.includes("what have they made") ||
      question.includes("what is the score");

    const asksForRunRate =
      hasKeyword(question, ["run rate", "runrate", "rr"]) ||
      question.includes("runs per over");

    const asksForWickets =
      hasKeyword(question, ["wicket", "out", "dismissed"]) ||
      question.includes("how many players are out");

    const asksForOvers =
      hasKeyword(question, ["over", "overs"]) ||
      question.includes("how much time played");

    const asksForBatting =
      question.includes("who is batting") ||
      question.includes("which team is batting") ||
      question.includes("batting team") ||
      question.includes("who bats");

    const asksForBowling =
      question.includes("who is bowling") ||
      question.includes("which team is bowling") ||
      question.includes("bowling team");

    const asksForRecentBalls =
      question.includes("recent balls") ||
      question.includes("last ball") ||
      question.includes("last over") ||
      question.includes("last few balls");

    const asksForCommentary =
      question.includes("commentary") ||
      question.includes("what happened") ||
      question.includes("last update");

    const asksForLiveData =
      asksForScore ||
      asksForRunRate ||
      asksForWickets ||
      asksForOvers ||
      asksForBatting ||
      asksForBowling ||
      asksForRecentBalls ||
      asksForCommentary;

    // 11. UPCOMING MATCH PROTECTION
    if (isUpcoming && (asksForLiveData || asksForTopScorer)) {
      return sendAnswer(
        res,
        originalQuestion,
        `${team1} vs ${team2} has not started yet. There is no live match data available.`,
        true,
        {
          matchId: match.id,
          team1,
          team2,
          status
        }
      );
    }

    // 12. ANSWER MATCH QUESTION
    let answer = "";
    let matched = true;

    if (
      question.includes("which teams") ||
      question.includes("who is playing") ||
      question.includes("teams playing") ||
      question.includes("between which teams") ||
      question.includes("today match")
    ) {
      answer = `This match is between ${team1} and ${team2}.`;

    // Top scorer: do not guess without batter-wise data.
    } else if (asksForTopScorer) {
      matched = false;
      answer =
        "Batter-wise scoring data is not available for this match. I cannot identify the top scorer without individual batter scores.";

    } else if (asksForScore) {
      answer = isCompleted
        ? `${battingTeam} finished with ${score}/${wickets} in ${oversText} overs.`
        : `${battingTeam} have scored ${score}/${wickets} in ${oversText} overs.`;

    } else if (asksForRunRate) {
      answer = isCompleted
        ? `The final run rate was ${runRate} runs per over.`
        : `The current run rate is ${runRate} runs per over.`;

    } else if (asksForWickets) {
      answer = isCompleted
        ? `${wickets} wickets fell in the innings.`
        : `${wickets} wickets have fallen. ${battingTeam} are batting.`;

    } else if (asksForOvers) {
      answer = `The innings has reached ${oversText} overs.`;

    } else if (asksForBatting) {
      answer = `${battingTeam} are batting.`;

    } else if (asksForBowling) {
      answer = `${bowlingTeam} are bowling.`;

    } else if (asksForRecentBalls) {
      let recentBalls = match.recent_balls || [];

      if (typeof recentBalls === "string") {
        try {
          recentBalls = JSON.parse(recentBalls);
        } catch {
          recentBalls = [];
        }
      }

      answer =
        Array.isArray(recentBalls) && recentBalls.length > 0
          ? `Recent balls: ${JSON.stringify(recentBalls)}`
          : "No recent ball information is available yet.";

    } else if (asksForCommentary) {
      answer =
        match.commentary || "No commentary is available yet.";

    } else if (
      question.includes("match status") ||
      question.includes("is match live") ||
      question.includes("match started") ||
      question.includes("is the match over")
    ) {
      answer = `Match status: ${status}. ${team1} vs ${team2}.`;

    } else if (
      question.includes("target") ||
      question.includes("to win")
    ) {
      answer =
        "The target is not available in the current match data.";

    } else {
      matched = false;
      answer =
        "I am MatchPulse AI 🤖. I can help with this selected match's score, wickets, overs, teams and commentary. You can also ask me about cricket rules. 😊";
    }

    return sendAnswer(
      res,
      originalQuestion,
      answer,
      matched,
      matchData
    );

  } catch (error) {
    console.error("Ask Match Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to process your question."
    });
  }
};

module.exports = { askMatch };
