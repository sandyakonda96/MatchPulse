
const { Pool } = require("pg");
require("dotenv").config();

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: Number(process.env.DB_PORT) || 5432,

  // Neon PostgreSQL SSL connection
  ssl: {
    rejectUnauthorized: false,
  },

  // Connection pool settings
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

// Test database connection
pool.connect()
  .then((client) => {
    console.log("PostgreSQL Connected Successfully!");
    client.release();
  })
  .catch((error) => {
    console.error("Database Connection Error:", error.message);
  });

// Handle unexpected database errors
pool.on("error", (error) => {
  console.error("PostgreSQL Pool Error:", error.message);
});

module.exports = pool;
