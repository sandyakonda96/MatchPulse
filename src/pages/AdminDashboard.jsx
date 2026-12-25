
import React, { useEffect, useRef, useState } from "react";
import API from "../services/api";
import "./AdminDashboard.css";

function AdminDashboard() {
  const initialForm = {
    team1: "",
    team2: "",
    batting_team: "",
    bowling_team: "",
    status: "upcoming"
  };

  const [formData, setFormData] = useState(initialForm);
  const [matches, setMatches] = useState([]);
  const [users, setUsers] = useState([]);
  const [message, setMessage] = useState("");
  const [userMessage, setUserMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [usersLoading, setUsersLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);

  // Prevent duplicate form submissions
  const submittingRef = useRef(false);

  const currentUser = JSON.parse(
    localStorage.getItem("user") || "null"
  );

  // Fetch matches
  const fetchMatches = async () => {
    try {
      setFetching(true);

      const response = await API.get("/api/matches");

      setMatches(response.data.matches || []);
    } catch (error) {
      setMessage("Unable to load matches.");
    } finally {
      setFetching(false);
    }
  };

  // Fetch users
  const fetchUsers = async () => {
    try {
      setUsersLoading(true);

      const response = await API.get("/api/auth/users");

      setUsers(response.data.users || []);
    } catch (error) {
      setUserMessage(
        error.response?.data?.message || "Unable to load users."
      );
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    fetchMatches();
    fetchUsers();
  }, []);

  // Handle form inputs
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previousData) => ({
      ...previousData,
      [name]: value
    }));
  };

  // Create or update match
  const handleSubmit = async (e) => {
    e.preventDefault();

    // Stop duplicate submissions
    if (submittingRef.current) {
      return;
    }

    setMessage("");

    const team1 = formData.team1.trim();
    const team2 = formData.team2.trim();
    const batting = formData.batting_team.trim();
    const bowling = formData.bowling_team.trim();

    // Validate fields
    if (!team1 || !team2 || !batting || !bowling) {
      setMessage("Please fill all fields.");
      return;
    }

    if (team1.toLowerCase() === team2.toLowerCase()) {
      setMessage("Please enter two different teams.");
      return;
    }

    if (
      ![team1, team2].some(
        (team) => team.toLowerCase() === batting.toLowerCase()
      )
    ) {
      setMessage("Batting team must be Team 1 or Team 2.");
      return;
    }

    if (
      ![team1, team2].some(
        (team) => team.toLowerCase() === bowling.toLowerCase()
      )
    ) {
      setMessage("Bowling team must be Team 1 or Team 2.");
      return;
    }

    if (batting.toLowerCase() === bowling.toLowerCase()) {
      setMessage("Batting and bowling teams must be different.");
      return;
    }

    // Lock submission only after validation succeeds
    submittingRef.current = true;
    setLoading(true);

    try {
      let response;

      if (editingId) {
        response = await API.put(
          `/api/matches/${editingId}`,
          {
            ...formData,
            team1,
            team2,
            batting_team: batting,
            bowling_team: bowling
          }
        );
      } else {
        response = await API.post(
          "/api/matches",
          {
            ...formData,
            team1,
            team2,
            batting_team: batting,
            bowling_team: bowling
          }
        );
      }

      if (response.data.success) {
        setMessage(
          editingId
            ? "Match updated successfully!"
            : "Match created successfully!"
        );

        setFormData(initialForm);
        setEditingId(null);

        await fetchMatches();
      } else {
        setMessage(
          response.data.message || "Unable to save match."
        );
      }
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to save match."
      );
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  // Edit match
  const handleEdit = (match) => {
    setEditingId(match.id);

    setFormData({
      team1: match.team1 || "",
      team2: match.team2 || "",
      batting_team: match.batting_team || match.team1 || "",
      bowling_team: match.bowling_team || match.team2 || "",
      status: match.status || "upcoming"
    });

    setMessage("");

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };

  // Cancel edit
  const handleCancel = () => {
    setEditingId(null);
    setFormData(initialForm);
    setMessage("");
  };

  // Delete match
  const handleDeleteMatch = async (id) => {
    if (!window.confirm("Are you sure you want to delete this match?")) {
      return;
    }

    try {
      setMessage("");

      const response = await API.delete(`/api/matches/${id}`);

      if (response.data.success) {
        setMessage("Match deleted successfully!");

        if (editingId === id) {
          handleCancel();
        }

        await fetchMatches();
      }
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to delete match."
      );
    }
  };

  // Update user role
  const handleRoleChange = async (userId, newRole) => {
    const confirmed = window.confirm(
      `Change this user's role to ${newRole}?`
    );

    if (!confirmed) {
      await fetchUsers();
      return;
    }

    try {
      setUserMessage("");

      const response = await API.put(
        `/api/auth/users/${userId}/role`,
        { role: newRole }
      );

      if (response.data.success) {
        setUserMessage("User role updated successfully!");
        await fetchUsers();
      }
    } catch (error) {
      setUserMessage(
        error.response?.data?.message || "Unable to update user role."
      );

      await fetchUsers();
    }
  };

  // Delete user
  const handleDeleteUser = async (user) => {
    if (Number(user.id) === Number(currentUser?.id)) {
      setUserMessage("You cannot delete your own account.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete ${user.name}?`
    );

    if (!confirmed) {
      return;
    }

    try {
      setUserMessage("");

      const response = await API.delete(
        `/api/auth/users/${user.id}`
      );

      if (response.data.success) {
        setUserMessage("User deleted successfully!");
        await fetchUsers();
      }
    } catch (error) {
      setUserMessage(
        error.response?.data?.message || "Unable to delete user."
      );
    }
  };

  return (
    <div className="admin-dashboard">

      <div className="admin-heading">
        <h1>Admin Dashboard</h1>
        <p>Manage cricket matches and registered users.</p>
      </div>

      {/* CREATE / EDIT MATCH */}
      <div className="admin-create-match">
        <h2>{editingId ? "Edit Match" : "Create New Match"}</h2>

        <form onSubmit={handleSubmit}>
          <label>Team 1</label>
          <input
            type="text"
            name="team1"
            placeholder="Enter first team"
            value={formData.team1}
            onChange={handleChange}
            disabled={loading}
          />

          <label>Team 2</label>
          <input
            type="text"
            name="team2"
            placeholder="Enter second team"
            value={formData.team2}
            onChange={handleChange}
            disabled={loading}
          />

          <label>Batting Team</label>
          <select
            name="batting_team"
            value={formData.batting_team}
            onChange={handleChange}
            disabled={loading}
          >
            <option value="">Select batting team</option>
            <option value={formData.team1}>
              {formData.team1 || "Team 1"}
            </option>
            <option value={formData.team2}>
              {formData.team2 || "Team 2"}
            </option>
          </select>

          <label>Bowling Team</label>
          <select
            name="bowling_team"
            value={formData.bowling_team}
            onChange={handleChange}
            disabled={loading}
          >
            <option value="">Select bowling team</option>
            <option value={formData.team1}>
              {formData.team1 || "Team 1"}
            </option>
            <option value={formData.team2}>
              {formData.team2 || "Team 2"}
            </option>
          </select>

          <label>Match Status</label>
          <select
            name="status"
            value={formData.status}
            onChange={handleChange}
            disabled={loading}
          >
            <option value="upcoming">Upcoming</option>
            <option value="LIVE">Live</option>
            <option value="completed">Completed</option>
          </select>

          <button type="submit" disabled={loading}>
            {loading
              ? "Please wait..."
              : editingId
              ? "Update Match"
              : "Create Match"}
          </button>

          {editingId && (
            <button
              type="button"
              className="admin-cancel-btn"
              onClick={handleCancel}
              disabled={loading}
            >
              Cancel Edit
            </button>
          )}
        </form>

        {message && (
          <p className="admin-message" role="status">
            {message}
          </p>
        )}
      </div>

      {/* MATCH MANAGEMENT */}
      <div className="admin-match-management">
        <div className="admin-match-header">
          <div>
            <h2>Match Management</h2>
            <p>Total Matches: {matches.length}</p>
          </div>

          <button
            type="button"
            onClick={fetchMatches}
            className="admin-refresh-btn"
            disabled={fetching}
          >
            {fetching ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {fetching ? (
          <p>Loading matches...</p>
        ) : matches.length === 0 ? (
          <p>No matches available.</p>
        ) : (
          <div className="admin-match-list">
            {matches.map((match) => (
              <div className="admin-match-card" key={match.id}>
                <div className="admin-match-info">
                  <h3>
                    {match.team1} vs {match.team2}
                  </h3>

                  <p>Batting: {match.batting_team || "-"}</p>
                  <p>Bowling: {match.bowling_team || "-"}</p>

                  <span className="admin-status">
                    {match.status}
                  </span>
                </div>

                <div className="admin-match-actions">
                  <button
                    type="button"
                    className="admin-edit-btn"
                    onClick={() => handleEdit(match)}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    className="admin-delete-btn"
                    onClick={() => handleDeleteMatch(match.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* USER MANAGEMENT */}
      <div className="admin-user-management">
        <div className="admin-user-header">
          <div>
            <h2>User Management</h2>
            <p>Total Registered Users: {users.length}</p>
          </div>

          <button
            type="button"
            className="admin-refresh-btn"
            onClick={fetchUsers}
            disabled={usersLoading}
          >
            {usersLoading ? "Refreshing..." : "Refresh Users"}
          </button>
        </div>

        {userMessage && (
          <p className="admin-user-message" role="status">
            {userMessage}
          </p>
        )}

        {usersLoading ? (
          <p>Loading users...</p>
        ) : users.length === 0 ? (
          <p>No registered users found.</p>
        ) : (
          <div className="admin-user-list">
            {users.map((user) => (
              <div className="admin-user-card" key={user.id}>
                <div className="admin-user-info">
                  <h3>
                    {user.name}

                    {Number(user.id) === Number(currentUser?.id) && (
                      <span className="admin-you-label">You</span>
                    )}
                  </h3>

                  <p>{user.email}</p>

                  <small>
                    Joined:{" "}
                    {user.created_at
                      ? new Date(user.created_at).toLocaleDateString()
                      : "-"}
                  </small>
                </div>

                <div className="admin-user-actions">
                  <select
                    value={user.role}
                    disabled={
                      Number(user.id) === Number(currentUser?.id)
                    }
                    onChange={(e) =>
                      handleRoleChange(user.id, e.target.value)
                    }
                    aria-label={`Role for ${user.name}`}
                  >
                    <option value="fan">Fan</option>
                    <option value="admin">Admin</option>
                  </select>

                  <button
                    type="button"
                    className="admin-delete-btn"
                    disabled={
                      Number(user.id) === Number(currentUser?.id)
                    }
                    onClick={() => handleDeleteUser(user)}
                  >
                    Delete User
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}

export default AdminDashboard;
