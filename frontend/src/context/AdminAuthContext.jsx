import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { apiGet, apiPost } from "../services/apiClient";

const AdminAuthContext = createContext(null);

const ADMIN_ROLES = new Set(["super_admin", "admin", "staff"]);

export function AdminAuthProvider({ children }) {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith("/admin-portal");
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(isAdminRoute);

  const checkAdmin = useCallback(async () => {
    if (!isAdminRoute) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const session = await apiGet("/api/auth/status/");
      if (!session?.authenticated || !ADMIN_ROLES.has(session.role)) {
        setAdmin(null);
        return;
      }
      const data = await apiGet("/api/admin/me/");
      setAdmin(data);
    } catch {
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  }, [isAdminRoute]);

  useEffect(() => {
    checkAdmin();
  }, [checkAdmin]);

  const login = async (username, password) => {
    const data = await apiPost("/api/admin/login/", { username, password });
    setAdmin(data.admin);
    return data.admin;
  };

  const logout = async () => {
    try {
      await apiPost("/api/admin/logout/", {});
    } catch {
      // Clear state even on network disconnect
    } finally {
      setAdmin(null);
    }
  };

  return (
    <AdminAuthContext.Provider
      value={{
        admin,
        loading,
        login,
        logout,
        refreshAdmin: checkAdmin,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error("useAdminAuth must be used within an AdminAuthProvider");
  }
  return context;
}
