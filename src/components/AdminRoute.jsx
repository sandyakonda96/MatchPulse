
import React from "react";
import { Navigate, Outlet } from "react-router-dom";

function AdminRoute() {
  const user = JSON.parse(localStorage.getItem("user") || "null");

  if (!user || String(user.role).toLowerCase() !== "admin") {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

export default AdminRoute;
