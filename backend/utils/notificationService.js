
const pool = require("../config/db");

// Send a notification to every registered user
const notifyAllUsers = async (title, message, type) => {
  try {
    const result = await pool.query(
      `INSERT INTO notifications
       (user_id, title, message, type)
       SELECT id, $1, $2, $3
       FROM users
       RETURNING id, user_id`,
      [title, message, type]
    );

    console.log(
      `Notification created for ${result.rowCount} users.`
    );

    return result.rowCount;
  } catch (error) {
    console.error("Notify All Users Error:", error.message);
    return 0;
  }
};

// Send a notification to one specific user
const notifyUser = async (userId, title, message, type) => {
  try {
    await pool.query(
      `INSERT INTO notifications
       (user_id, title, message, type)
       VALUES ($1, $2, $3, $4)`,
      [userId, title, message, type]
    );

    return true;
  } catch (error) {
    console.error("Notify User Error:", error.message);
    return false;
  }
};

module.exports = {
  notifyAllUsers,
  notifyUser
};
