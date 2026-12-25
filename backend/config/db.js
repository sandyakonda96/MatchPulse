
const { Pool } = require("pg");
require("dotenv").config();

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT || 5433,
});

// Database connection test
pool.connect()
  .then((client) => {
    console.log("PostgreSQL Connected Successfully!");
    client.release();
  })
  .catch((error) => {
    console.error("Database Connection Error:", error.message);
  });

// Handle database errors
pool.on("error", (error) => {
  console.error("PostgreSQL Error:", error.message);
});

module.exports = pool;
