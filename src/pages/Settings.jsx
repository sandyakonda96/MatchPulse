
import React, { useEffect, useState } from "react";
import {
  User, Bell, Lock, Palette, Save, Eye, EyeOff
} from "lucide-react";
import API from "../services/api";
import "./Settings.css";

function Settings() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  const [notifications, setNotifications] = useState(true);
  const [matchAlerts, setMatchAlerts] = useState(true);
  const [theme, setTheme] = useState("Dark");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Load profile and saved preferences
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const response = await API.get("/api/auth/profile");

        setName(response.data.user.name || "");
        setEmail(response.data.user.email || "");

        localStorage.setItem(
          "user",
          JSON.stringify(response.data.user)
        );

        const savedPreferences = JSON.parse(
          localStorage.getItem("matchpulsePreferences") || "{}"
        );

        setNotifications(savedPreferences.notifications ?? true);
        setMatchAlerts(savedPreferences.matchAlerts ?? true);
        setTheme(savedPreferences.theme || "Dark");

      } catch (err) {
        setError(
          err.response?.data?.message || "Unable to load settings."
        );
      } finally {
        setLoading(false);
      }
    };

    loadSettings();
  }, []);

  // Save profile and preferences
  const handleSave = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      setMessage("");
      setError("");

      const response = await API.put("/api/auth/profile", {
        name,
        email
      });

      localStorage.setItem(
        "user",
        JSON.stringify(response.data.user)
      );

      localStorage.setItem(
        "matchpulsePreferences",
        JSON.stringify({
          notifications,
          matchAlerts,
          theme
        })
      );

      setMessage("Settings saved successfully!");

    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to save settings."
      );
    } finally {
      setSaving(false);
    }
  };

  // Change password
  const handlePasswordChange = async (e) => {
    e.preventDefault();

    try {
      setError("");
      setMessage("");

      await API.put("/api/auth/change-password", {
        currentPassword,
        newPassword
      });

      setCurrentPassword("");
      setNewPassword("");

      setMessage("Password changed successfully!");

    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to change password."
      );
    }
  };

  if (loading) {
    return <div className="settings-page">Loading settings...</div>;
  }

  return (
    <div className="settings-page">

      <div className="welcome-section">
        <div>
          <h1>Settings ⚙️</h1>
          <p>Manage your MatchPulse account and preferences.</p>
        </div>
      </div>

      {message && <p className="settings-success">{message}</p>}
      {error && <p className="settings-error">{error}</p>}

      <form onSubmit={handleSave}>

        <div className="settings-card">
          <div className="settings-heading">
            <User size={21} />
            <h2>Profile Information</h2>
          </div>

          <div className="settings-field">
            <label>Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="settings-field">
            <label>Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="settings-card">
          <div className="settings-heading">
            <Bell size={21} />
            <h2>Notification Preferences</h2>
          </div>

          <div className="setting-toggle">
            <div>
              <h3>Push Notifications</h3>
              <p>Receive important MatchPulse notifications.</p>
            </div>

            <input
              type="checkbox"
              checked={notifications}
              onChange={(e) => setNotifications(e.target.checked)}
            />
          </div>

          <div className="setting-toggle">
            <div>
              <h3>Live Match Alerts</h3>
              <p>Get notified about wickets and match updates.</p>
            </div>

            <input
              type="checkbox"
              checked={matchAlerts}
              onChange={(e) => setMatchAlerts(e.target.checked)}
            />
          </div>
        </div>

        <div className="settings-card">
          <div className="settings-heading">
            <Palette size={21} />
            <h2>Appearance</h2>
          </div>

          <div className="settings-field">
            <label>Select Theme</label>

            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
            >
              <option value="Dark">Dark Theme</option>
              <option value="Light">Light Theme</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          className="save-settings-btn"
          disabled={saving}
        >
          <Save size={18} />
          {saving ? "Saving..." : "Save Settings"}
        </button>

      </form>

      <form onSubmit={handlePasswordChange}>
        <div className="settings-card">
          <div className="settings-heading">
            <Lock size={21} />
            <h2>Account Security</h2>
          </div>

          <div className="settings-field">
            <label>Current Password</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </div>

          <div className="settings-field">
            <label>New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>

          <button type="submit" className="save-settings-btn">
            <Lock size={18} />
            Change Password
          </button>
        </div>
      </form>

    </div>
  );
}

export default Settings;
