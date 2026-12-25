
import React from "react";
import { NavLink } from "react-router-dom";

import {
  Home,
  Radio,
  Trophy,
  Target,
  MessageCircle,
  Settings,
  ShieldCheck,
  Sparkles
} from "lucide-react";

const Sidebar = () => {
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const isAdmin = String(user?.role || "").toLowerCase() === "admin";

  return (
    <aside className="sidebar">
      <div className="sidebar-section">
        <p className="sidebar-heading">MENU</p>

        <NavLink to="/" end className={({ isActive }) =>
          isActive ? "sidebar-link active" : "sidebar-link"
        }>
          <Home size={19} />
          <span>Dashboard</span>
        </NavLink>

        <NavLink to="/live-matches" className={({ isActive }) =>
          isActive ? "sidebar-link active" : "sidebar-link"
        }>
          <Radio size={19} />
          <span>Live Matches</span>
        </NavLink>

        <NavLink to="/predictions" className={({ isActive }) =>
          isActive ? "sidebar-link active" : "sidebar-link"
        }>
          <Target size={19} />
          <span>Predictions</span>
        </NavLink>

        <NavLink to="/leaderboard" className={({ isActive }) =>
          isActive ? "sidebar-link active" : "sidebar-link"
        }>
          <Trophy size={19} />
          <span>Leaderboard</span>
        </NavLink>

        <NavLink to="/chat" className={({ isActive }) =>
          isActive ? "sidebar-link active" : "sidebar-link"
        }>
          <MessageCircle size={19} />
          <span>Fan Chat</span>
        </NavLink>

        <NavLink to="/ask-match" className={({ isActive }) =>
          isActive ? "sidebar-link active" : "sidebar-link"
        }>
          <Sparkles size={19} />
          <span>Ask the Match</span>
        </NavLink>

        {isAdmin && (
          <>
            <p className="sidebar-heading admin-heading">
              ADMINISTRATION
            </p>

            <NavLink to="/admin" className={({ isActive }) =>
              isActive ? "sidebar-link active" : "sidebar-link"
            }>
              <ShieldCheck size={19} />
              <span>Admin Dashboard</span>
            </NavLink>
          </>
        )}
      </div>

      <div className="sidebar-bottom">
        <NavLink to="/settings" className={({ isActive }) =>
          isActive ? "sidebar-link active" : "sidebar-link"
        }>
          <Settings size={19} />
          <span>Settings</span>
        </NavLink>
      </div>
    </aside>
  );
};

export default Sidebar;
