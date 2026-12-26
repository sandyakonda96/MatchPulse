# MatchPulse – System Architecture

## 1. Project Overview

MatchPulse is a full-stack real-time cricket platform that allows users to follow live cricket matches, view ball-by-ball updates, make next-over predictions, participate in fan chat, and check leaderboards.

## 2. Technology Stack

- **Frontend:** React.js, CSS, Axios
- **Backend:** Node.js, Express.js
- **Real-Time Communication:** Socket.IO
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
       +-------+--------+
       |                |
       v                v
   PostgreSQL        Socket.IO
       |                |
       |                v
       |         Real-Time Events
       |                |
       +----------------+
               |
               v
        React.js Frontend
```

## 4. Main Modules

- User Authentication and Role Management
- Live Cricket Scores and Ball-by-Ball Updates
- Real-Time Match Updates
- Next-Over Predictions and Scoring
- Fan Chat and Message Moderation
- Rule-Based Match Commentary
- Ask Match – Match Statistics Assistant
- Leaderboard
- Admin Dashboard

## 5. Database Design / Data Model

PostgreSQL is used for persistent application data.

The main database entities include:

| Entity | Purpose |
|---|---|
| users | Stores user and account information |
| matches | Stores cricket match information |
| deliveries | Stores ball-by-ball match records |
| predictions | Stores user predictions and scoring information |
| fan_messages | Stores fan chat messages |
| notifications | Stores user notifications |

### Logical Relationships

- Users participate in match predictions.
- Matches contain delivery records.
- Users participate in match-based fan chat.
- Notifications are associated with application users.

These describe the logical data model; actual database columns and foreign-key constraints are defined by the database schema.

## 6. Communication Flow

### REST API

The React frontend communicates with the Express backend through HTTP requests for authentication, match information, predictions, and other application operations.

### Socket.IO

Socket.IO provides real-time communication for live match updates and fan chat.

The reconnect mechanism supports resuming match updates and receiving missed delivery records.

## 7. Authentication and Security

- JWT-based authentication.
- Role-based access for users and administrators.
- Environment variables are used for sensitive configuration.
- Passwords and database credentials are not stored in source code.

## 8. Design Decisions and Trade-offs

- React.js provides reusable UI components.
- Express.js provides a lightweight backend API.
- PostgreSQL provides relational data storage.
- Socket.IO supports real-time updates and communication.
- JWT supports stateless authentication.
- Rule-based commentary provides match insights without depending on an external AI service.

## 9. Deployment Architecture

- **Frontend:** Vercel
- **Backend:** Render
- **Database:** Neon PostgreSQL

The frontend communicates with the deployed backend through the configured API and Socket.IO connections.
