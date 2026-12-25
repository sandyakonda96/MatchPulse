# MatchPulse 🏏

MatchPulse is a full-stack real-time cricket platform built to enhance the cricket fan experience. It provides live match score updates, ball-by-ball commentary, next-over run predictions, leaderboards, and real-time fan interaction through match-based chat.

## Key Features

- Secure User Signup and Login
- Fan and Admin Role Management
- Live Cricket Scores and Ball-by-Ball Updates
- Real-Time Match Updates
- Next-Over Run Predictions
- Prediction Points and Leaderboard
- Real-Time Fan Chat with Message Moderation
- Ask Match – Match Statistics Assistant
- Rule-Based Match Commentary
- Admin Dashboard
- Responsive Design for Desktop and Mobile

## Technologies Used

- **Frontend:** React.js, CSS, Axios, Socket.IO Client
- **Backend:** Node.js, Express.js, Socket.IO, JWT
- **Database:** PostgreSQL

## Project Setup

### Prerequisites

- Node.js and npm
- PostgreSQL
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/sandyakonda96/MatchPulse.git
cd MatchPulse
```

### 2. Install Frontend Dependencies

```bash
npm install
```

### 3. Install Backend Dependencies

```bash
cd backend
npm install
```

### 4. Configure Environment Variables

Create the required `.env` files using the actual environment variable names used by the application.

- Root `.env` – [TODO: confirm frontend variables, if any]
- `backend/.env` – [TODO: add actual backend variable names]

Never commit real passwords, API keys, JWT secrets, or database credentials.

An `.env.example` file should be provided with placeholder values only.

### 5. Run the Backend

```bash
cd backend
npm run dev
```

### 6. Run the Frontend

Open another terminal in the project root:

```bash
npm start
```

## Test Logins

| Role | Email | Password |
|---|---|---|
| Admin | [TODO] | [TODO] |
| Fan/User | [TODO] | [TODO] |

Use valid test accounts configured for the deployed application. Do not publish personal credentials.

## Feature Status

| Feature | Status |
|---|---|
| User Authentication | Implemented |
| Role Management | Implemented |
| Live Match Updates | Implemented |
| Ball-by-Ball Updates | Implemented |
| Predictions | Implemented – final verification pending |
| Leaderboard | Implemented |
| Fan Chat and Moderation | Implemented |
| Ask Match | Implemented |
| Rule-Based Commentary | Implemented |
| Responsive UI | Implemented |
| Deployment | Pending |

## AI Usage Log

ChatGPT was used as an assistance tool during development for:
- Understanding implementation approaches.
- Debugging and resolving development issues.
- Reviewing project structure and documentation.
- Improving explanations and project documentation.

The developer is responsible for reviewing, testing, and understanding the submitted implementation.

## Project Objective

To create an interactive cricket platform where fans can follow live matches, predict match events, compete with other users, and connect with fellow cricket enthusiasts in real time.

## Repository

[GitHub – MatchPulse](https://github.com/sandyakonda96/MatchPulse)
