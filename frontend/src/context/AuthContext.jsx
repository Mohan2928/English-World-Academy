import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { apiGet, apiPatch, apiPost, getCookie, getCsrfToken } from "../services/apiClient";

export { getCookie, getCsrfToken };

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith("/admin-portal");
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(!isAdminRoute);

  // Check current session on mount (skips admin routes; uses 200 OK /api/auth/status/ to avoid 403 noise)
  const checkAuth = useCallback(async () => {
    if (isAdminRoute) {
      setLoading(false);
      return;
    }
    try {
      const session = await apiGet("/api/auth/status/");
      if (!session?.authenticated || session.role !== "student") {
        setStudent(null);
        return;
      }

      if (session.must_change_password) {
        setStudent({
          must_change_password: true,
          must_agree_to_terms: !!session.must_agree_to_terms,
          agreed_to_terms: !!session.agreed_to_terms,
        });
        return;
      }

      const data = await apiGet("/api/students/me/");
      setStudent({
        ...data,
        must_change_password: false,
        agreed_to_terms: !!data.agreed_to_terms,
        must_agree_to_terms: !data.agreed_to_terms,
      });
    } catch {
      setStudent(null);
    } finally {
      setLoading(false);
    }
  }, [isAdminRoute]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Login
  const login = async (email, password) => {
    const data = await apiPost("/api/students/login/", { email, password });

    const studentData = data.student
      ? {
          ...data.student,
          must_change_password: !!data.must_change_password,
          must_agree_to_terms: !!data.must_agree_to_terms,
          agreed_to_terms: !!data.agreed_to_terms,
        }
      : null;
    setStudent(studentData);
    return {
      student: studentData,
      must_change_password: !!data.must_change_password,
      must_agree_to_terms: !!data.must_agree_to_terms,
      agreed_to_terms: !!data.agreed_to_terms,
    };
  };

  // Logout
  const logout = async () => {
    try {
      await apiPost("/api/students/logout/", {});
    } catch {
      // Even if network error, clear client state
    } finally {
      setStudent(null);
    }
  };

  // Update Profile
  const updateProfile = async (updates) => {
    const data = await apiPatch("/api/students/me/", updates);
    setStudent((prev) => ({ ...prev, ...data }));
    return data;
  };

  const changePassword = async (payload) => {
    const data = await apiPost("/api/students/change-password/", payload);
    try {
      const me = await apiGet("/api/students/me/");
      setStudent({ ...me, must_change_password: false });
    } catch {
      setStudent((prev) => (prev ? { ...prev, must_change_password: false } : prev));
    }
    return data;
  };

  const acceptTerms = async () => {
    const data = await apiPost("/api/students/accept-terms/", { agree_terms: true });
    setStudent((prev) => ({
      ...prev,
      agreed_to_terms: true,
      must_agree_to_terms: false,
      agreed_to_terms_at: data.agreed_to_terms_at,
    }));
    return data;
  };

  return (
    <AuthContext.Provider
      value={{
        student,
        loading,
        login,
        logout,
        updateProfile,
        changePassword,
        acceptTerms,
        refreshStudent: checkAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
