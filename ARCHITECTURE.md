# MatchPulse – System Architecture

## 1. Project Overview

MatchPulse is a full-stack real-time cricket platform that allows users to follow live cricket matches, view ball-by-ball updates, make next-over predictions, participate in fan chat, and check leaderboards.

## 2. Technology Stack

- **Frontend:** React.js, CSS, Axios, Socket.IO Client
- **Backend:** Node.js, Express.js, Socket.IO
- **Database:** PostgreSQL
- **Authentication:** JWT

## 3. High-Level Architecture

```text
                Users
                  |
                  v
          React.js Frontend
                  |
          HTTP / REST API
                  |
                  v
          Node.js + Express
                  |
          +-------+-------+
          |               |
          v               v
     PostgreSQL       Socket.IO
                          |
                          v
                  Real-time Updates
                          |
                          v
                    React Frontend
```

## 4. Main Modules

- User Authentication and Role Management
- Live Cricket Scores and Ball-by-Ball Updates
- Real-Time Match Updates
- Next-Over Predictions and Scoring
- Fan Chat and Message Moderation
- Rule-Based Match Commentary and Ask Match
- Leaderboard
- Admin Dashboard

## 5. Data Storage

PostgreSQL is used to store application data, including user, match, prediction, and chat-related records.

## 6. Design Decisions and Trade-offs

- React.js provides a component-based frontend.
- Express.js handles backend API requests.
- PostgreSQL provides relational data storage.
- Socket.IO supports real-time communication.
- JWT is used for authenticated requests.
- Rule-based commentary provides predefined match insights without requiring an external AI service.
