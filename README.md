# MatchPulse 🏏

MatchPulse is a full-stack real-time cricket platform built to enhance the cricket fan experience. It provides live match updates, ball-by-ball information, next-over run predictions, leaderboards, and real-time fan interaction.

## Key Features

- User Signup and Login
- Fan and Admin Role Management
- Live Cricket Scores and Ball-by-Ball Updates
- Real-Time Match Updates using Socket.IO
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
- PostgreSQL database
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

Create `backend/.env` using the variable names below:

```env
DB_USER=your_database_username
DB_HOST=your_database_host
DB_NAME=your_database_name
DB_PASSWORD=your_database_password
DB_PORT=5432
JWT_SECRET=your_secure_jwt_secret
PORT=5000
```

The backend environment variables are documented in `backend/.env.example`.

Never commit real passwords, database credentials, or JWT secrets.

### 5. Run the Backend

From the `backend` directory:

```bash
npm run dev
```

### 6. Run the Frontend

Open another terminal in the project root:

```bash
npm start
```

The frontend runs locally at `http://localhost:3000`.

## Test Logins

- **Fan/User:** Create an account through the Signup page.
- **Admin:** Requires an authorized admin account.

No public demo credentials are provided.

## Feature Status

| Feature | Status |
|---|---|
| User Authentication | Implemented |
| Role Management | Implemented |
| Live Match Updates | Implemented |
| Ball-by-Ball Updates | Implemented |
| Predictions | Implemented; final settlement verification pending |
| Leaderboard | Implemented |
| Fan Chat and Moderation | Implemented |
| Ask Match | Implemented |
| Rule-Based Commentary | Implemented |
| Responsive UI | Implemented |
| Frontend Deployment | Live |
| Backend Deployment | Live |

## AI Usage Log

ChatGPT was used as an assistance tool during development for:

- Understanding implementation approaches.
- Debugging and resolving development issues.
- Reviewing project structure and documentation.
- Improving project documentation.

The developer is responsible for reviewing, testing, and understanding the submitted implementation.

## Project Objective

To create an interactive cricket platform where fans can follow live matches, predict match events, compete with other users, and connect with fellow cricket enthusiasts in real time.

## Live Application

https://match-pulse-alpha.vercel.app/

## GitHub Repository

https://github.com/sandyakonda96/MatchPulse
