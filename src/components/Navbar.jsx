
import React, { useEffect, useState, useRef } from "react";
import {
  Search,
  Bell,
  UserCircle,
  LogOut,
  X,
  CheckCheck
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";

const Navbar = () => {
  const navigate = useNavigate();

  const searchRef = useRef(null);
  const notificationRef = useRef(null);

  const user = JSON.parse(localStorage.getItem("user") || "null");

  const [searchTerm, setSearchTerm] = useState("");
  const [matches, setMatches] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);

  // Notification states
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [notificationError, setNotificationError] = useState("");

  // Fetch matches
  useEffect(() => {
    const fetchMatches = async () => {
      try {
        setSearchLoading(true);

        const response = await API.get("/api/matches");

        if (response.data.success) {
          setMatches(response.data.matches || []);
        } else if (Array.isArray(response.data)) {
          setMatches(response.data);
        }
      } catch (error) {
        console.error("Search Matches Error:", error);
      } finally {
        setSearchLoading(false);
      }
    };

    fetchMatches();
  }, []);

  // Filter matches
  const filteredMatches = matches.filter((match) => {
    const search = searchTerm.toLowerCase();

    return (
      match.team1?.toLowerCase().includes(search) ||
      match.team2?.toLowerCase().includes(search)
    );
  });

  // Open match details
  const handleMatchClick = (matchId) => {
    setSearchTerm("");
    setShowResults(false);
    navigate(`/match/${matchId}`);
  };

  // Fetch notifications
  const fetchNotifications = async () => {
    try {
      setNotificationLoading(true);
      setNotificationError("");

      const response = await API.get("/api/notifications");

      if (response.data.success) {
        setNotifications(response.data.notifications || []);
        setUnreadCount(Number(response.data.unreadCount || 0));
      }
    } catch (error) {
      console.error("Fetch Notifications Error:", error);
      setNotificationError(
        error.response?.data?.message || "Unable to load notifications."
      );
    } finally {
      setNotificationLoading(false);
    }
  };

  // Load notifications and periodically refresh unread count
  useEffect(() => {
    fetchNotifications();

    const interval = setInterval(() => {
      fetchNotifications();
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  // Open notification dropdown
  const handleNotificationClick = () => {
    const nextState = !showNotifications;

    setShowNotifications(nextState);
    setShowResults(false);

    if (nextState) {
      fetchNotifications();
    }
  };

  // Mark single notification as read
  const handleMarkAsRead = async (notification) => {
    if (notification.is_read) return;

    try {
      const response = await API.put(
        `/api/notifications/${notification.id}/read`
      );

      if (response.data.success) {
        setNotifications((previous) =>
          previous.map((item) =>
            item.id === notification.id
              ? { ...item, is_read: true }
              : item
          )
        );

        setUnreadCount((previous) => Math.max(0, previous - 1));
      }
    } catch (error) {
      console.error("Mark Notification Read Error:", error);
    }
  };

  // Mark all notifications as read
  const handleMarkAllRead = async () => {
    try {
      const response = await API.put("/api/notifications/read-all");

      if (response.data.success) {
        setNotifications((previous) =>
          previous.map((item) => ({
            ...item,
            is_read: true
          }))
        );

        setUnreadCount(0);
      }
    } catch (error) {
      console.error("Mark All Read Error:", error);
      setNotificationError("Unable to mark notifications as read.");
    }
  };

  // Open profile/settings
  const handleProfileClick = () => {
    navigate("/settings");
  };

  // Logout
  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    navigate("/login", { replace: true });
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target)
      ) {
        setShowResults(false);
      }

      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setShowNotifications(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  // Format notification date
  const formatDate = (date) => {
    if (!date) return "";

    return new Date(date).toLocaleString();
  };

  return (
    <nav className="navbar">

      {/* BRAND */}
      <div className="navbar-left">
        <h2 className="brand-name">
          MATCH<span>PULSE</span>
        </h2>
      </div>

      {/* SEARCH */}
      <div className="navbar-search-container" ref={searchRef}>
        <div className="navbar-search">
          <Search size={19} />

          <input
            type="text"
            placeholder="Search teams, matches..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setShowResults(true);
            }}
            onFocus={() => setShowResults(true)}
          />

          {searchTerm && (
            <button
              className="search-clear-btn"
              onClick={() => {
                setSearchTerm("");
                setShowResults(false);
              }}
              type="button"
            >
              <X size={17} />
            </button>
          )}
        </div>

        {showResults && searchTerm.trim() && (
          <div className="search-results">

            {searchLoading ? (
              <p className="search-message">Loading matches...</p>
            ) : filteredMatches.length > 0 ? (
              filteredMatches.map((match) => (
                <button
                  key={match.id}
                  className="search-result-item"
                  onClick={() => handleMatchClick(match.id)}
                  type="button"
                >
                  <div>
                    <strong>
                      {match.team1} vs {match.team2}
                    </strong>
                    <span>{match.status || "Match"}</span>
                  </div>

                  <Search size={16} />
                </button>
              ))
            ) : (
              <p className="search-message">
                No matching teams or matches found.
              </p>
            )}

          </div>
        )}
      </div>

      {/* RIGHT SECTION */}
      <div className="navbar-right">

        {/* NOTIFICATIONS */}
        <div
          className="notification-wrapper"
          ref={notificationRef}
        >
          <button
            className="notification-btn"
            type="button"
            title="Notifications"
            onClick={handleNotificationClick}
          >
            <Bell size={21} />

            {unreadCount > 0 && (
              <span className="notification-count">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="notification-dropdown">

              <div className="notification-header">
                <div>
                  <h3>Notifications</h3>
                  <p>{unreadCount} unread notifications</p>
                </div>

                <button
                  type="button"
                  className="notification-close"
                  onClick={() => setShowNotifications(false)}
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {notifications.length > 0 && unreadCount > 0 && (
                <button
                  type="button"
                  className="mark-all-read-btn"
                  onClick={handleMarkAllRead}
                >
                  <CheckCheck size={16} />
                  Mark all as read
                </button>
              )}

              <div className="notification-list">

                {notificationLoading ? (
                  <p className="notification-empty">
                    Loading notifications...
                  </p>
                ) : notificationError ? (
                  <p className="notification-empty">
                    {notificationError}
                  </p>
                ) : notifications.length === 0 ? (
                  <div className="notification-empty">
                    <Bell size={30} />
                    <p>No notifications yet.</p>
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <button
                      type="button"
                      key={notification.id}
                      className={`notification-item ${
                        notification.is_read ? "read" : "unread"
                      }`}
                      onClick={() => handleMarkAsRead(notification)}
                    >
                      <div className="notification-item-content">
                        <div className="notification-item-heading">
                          <strong>{notification.title}</strong>

                          {!notification.is_read && (
                            <span className="unread-indicator"></span>
                          )}
                        </div>

                        <p>{notification.message}</p>

                        <small>
                          {formatDate(notification.created_at)}
                        </small>
                      </div>
                    </button>
                  ))
                )}

              </div>
            </div>
          )}
        </div>

        {/* PROFILE */}
        <button
          className="profile profile-clickable"
          onClick={handleProfileClick}
          type="button"
          title="Open Settings"
        >
          <UserCircle size={30} />
          <span>{user?.name || "User"}</span>
        </button>

        {/* LOGOUT */}
        <button
          className="logout-btn"
          onClick={handleLogout}
          title="Logout"
          type="button"
        >
          <LogOut size={18} />
          <span>Logout</span>
        </button>

      </div>
    </nav>
  );
};

export default Navbar;
