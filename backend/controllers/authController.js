
const pool = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// ==========================
// USER SIGNUP
// ==========================
const signup = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required."
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await pool.query(
      "SELECT id FROM users WHERE email = $1",
      [normalizedEmail]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Email already registered."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (name, email, password)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, role`,
      [name.trim(), normalizedEmail, hashedPassword]
    );

    return res.status(201).json({
      success: true,
      message: "Registration successful!",
      user: result.rows[0]
    });
  } catch (error) {
    console.error("Signup Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Signup failed."
    });
  }
};

// ==========================
// USER LOGIN
// ==========================
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const result = await pool.query(
      "SELECT * FROM users WHERE email = $1",
      [normalizedEmail]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const user = result.rows[0];

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(200).json({
      success: true,
      message: "Login successful!",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error("Login Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Login failed."
    });
  }
};

// ==========================
// GET LOGGED-IN USER PROFILE
// ==========================
const getProfile = async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      `SELECT id, name, email, role, created_at
       FROM users WHERE id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    return res.status(200).json({
      success: true,
      user: result.rows[0]
    });
  } catch (error) {
    console.error("Get Profile Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch profile."
    });
  }
};

// ==========================
// UPDATE USER PROFILE
// ==========================
const updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { name, email } = req.body;

    if (!name?.trim() || !email?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Name and email are required."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const emailCheck = await pool.query(
      `SELECT id FROM users
       WHERE email = $1 AND id != $2`,
      [normalizedEmail, userId]
    );

    if (emailCheck.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "This email is already used by another account."
      });
    }

    const result = await pool.query(
      `UPDATE users
       SET name = $1, email = $2
       WHERE id = $3
       RETURNING id, name, email, role`,
      [name.trim(), normalizedEmail, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully!",
      user: result.rows[0]
    });
  } catch (error) {
    console.error("Update Profile Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to update profile."
    });
  }
};

// ==========================
// CHANGE PASSWORD
// ==========================
const changePassword = async (req, res) => {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current and new passwords are required."
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 8 characters."
      });
    }

    const result = await pool.query(
      "SELECT password FROM users WHERE id = $1",
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    const isMatch = await bcrypt.compare(
      currentPassword,
      result.rows[0].password
    );

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect."
      });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await pool.query(
      "UPDATE users SET password = $1 WHERE id = $2",
      [hashedPassword, userId]
    );

    return res.status(200).json({
      success: true,
      message: "Password changed successfully!"
    });
  } catch (error) {
    console.error("Change Password Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to change password."
    });
  }
};

// ==========================
// ADMIN: GET ALL USERS
// ==========================
const getAllUsers = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, role, created_at
       FROM users
       ORDER BY created_at DESC`
    );

    return res.status(200).json({
      success: true,
      totalUsers: result.rows.length,
      users: result.rows
    });
  } catch (error) {
    console.error("Get All Users Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch users."
    });
  }
};

// ==========================
// ADMIN: UPDATE USER ROLE
// ==========================
const updateUserRole = async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const role = String(req.body.role || "").toLowerCase();

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID."
      });
    }

    if (!["fan", "admin"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Role must be fan or admin."
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const target = await client.query(
        "SELECT id, role FROM users WHERE id = $1 FOR UPDATE",
        [userId]
      );

      if (target.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          success: false,
          message: "User not found."
        });
      }

      if (
        target.rows[0].role === "admin" &&
        role === "fan"
      ) {
        const admins = await client.query(
          "SELECT COUNT(*) FROM users WHERE role = 'admin'"
        );

        if (Number(admins.rows[0].count) <= 1) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            success: false,
            message: "Cannot remove the last admin."
          });
        }
      }

      const result = await client.query(
        `UPDATE users SET role = $1
         WHERE id = $2
         RETURNING id, name, email, role`,
        [role, userId]
      );

      await client.query("COMMIT");

      return res.status(200).json({
        success: true,
        message: "User role updated successfully!",
        user: result.rows[0]
      });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("Update User Role Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to update user role."
    });
  }
};

// ==========================
// ADMIN: DELETE USER
// ==========================
const deleteUser = async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const currentAdminId = Number(req.user.id);

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID."
      });
    }

    if (userId === currentAdminId) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own account here."
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const target = await client.query(
        "SELECT id, role FROM users WHERE id = $1 FOR UPDATE",
        [userId]
      );

      if (target.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          success: false,
          message: "User not found."
        });
      }

      if (target.rows[0].role === "admin") {
        const admins = await client.query(
          "SELECT COUNT(*) FROM users WHERE role = 'admin'"
        );

        if (Number(admins.rows[0].count) <= 1) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            success: false,
            message: "Cannot delete the last admin."
          });
        }
      }

      await client.query(
        "DELETE FROM users WHERE id = $1",
        [userId]
      );

      await client.query("COMMIT");

      return res.status(200).json({
        success: true,
        message: "User deleted successfully!"
      });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("Delete User Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to delete user."
    });
  }
};

// EXPORT CONTROLLERS
module.exports = {
  signup,
  login,
  getProfile,
  updateProfile,
  changePassword,
  getAllUsers,
  updateUserRole,
  deleteUser
};
