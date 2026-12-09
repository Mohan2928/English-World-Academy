import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAdminAuth } from "../../context/AdminAuthContext";

export default function AdminPortalOverview() {
  const { admin, logout } = useAdminAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/admin-portal/login", { replace: true });
  };

  if (!admin) return null;

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 pb-16">
      {/* Top Header */}
      <header className="bg-gray-800 border-b border-gray-700 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/images/logo.png" alt="English World Academy Logo" className="h-9 w-auto bg-white rounded p-1" />
            <div>
              <span className="font-bold text-lg text-white tracking-tight">EWA Admin Management</span>
              <span className="hidden sm:inline-block ml-2 px-2 py-0.5 bg-amber-500/20 text-amber-400 text-xs font-semibold rounded">
                Phase 4: Admin Portal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-sm font-semibold text-white">{admin.username}</span>
              <span className="text-xs text-gray-400">{admin.email || "Staff Account"}</span>
            </div>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600/80 hover:bg-red-600 text-white text-xs font-semibold rounded-lg transition cursor-pointer"
            >
              <i className="bi bi-box-arrow-right"></i> Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* Main Body */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {/* Module 1 Verification Banner */}
        <div className="bg-gradient-to-r from-gray-800 via-slate-800 to-gray-800 border border-gray-700 rounded-2xl p-6 sm:p-8 shadow-xl mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-2.5 py-0.5 bg-green-500/20 text-green-400 border border-green-500/30 text-xs font-bold rounded-full">
                  ✓ Module 1: Auth & RBAC Active
                </span>
                <span className="text-xs text-gray-400">Strict Server-Enforced</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                Welcome, {admin.first_name || admin.username}
              </h1>
              <p className="text-sm text-gray-400 mt-1">
                You are securely signed in with administrator privileges.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {admin.is_superuser && (
                <span className="px-3 py-1 bg-purple-500/20 text-purple-300 border border-purple-500/30 rounded-lg text-xs font-bold flex items-center gap-1.5">
                  <i className="bi bi-shield-fill-check"></i> Superuser
                </span>
              )}
              {admin.is_staff && (
                <span className="px-3 py-1 bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-lg text-xs font-bold flex items-center gap-1.5">
                  <i className="bi bi-person-badge"></i> Staff Member
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Security & Access Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 shadow-sm">
            <div className="w-10 h-10 rounded-lg bg-green-500/10 text-green-400 flex items-center justify-center text-xl mb-4">
              <i className="bi bi-shield-lock"></i>
            </div>
            <h3 className="text-base font-bold text-white mb-1">Role-Based Access Control</h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              Administrative APIs require active staff permissions. Standard student sessions and unauthenticated requests are rejected with 403 Forbidden.
            </p>
          </div>

          <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 shadow-sm">
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center text-xl mb-4">
              <i className="bi bi-cookie"></i>
            </div>
            <h3 className="text-base font-bold text-white mb-1">Session & CSRF Protection</h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              Protected by HTTP-only session cookies and CSRF tokens. No sensitive credentials or tokens are stored in browser localStorage.
            </p>
          </div>

          <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 shadow-sm">
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center text-xl mb-4">
              <i className="bi bi-grid-1x2"></i>
            </div>
            <h3 className="text-base font-bold text-white mb-1">Next: Phase 4 Modules</h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              Ready for Module 2: Dashboard Statistics, followed by Students, Enrollments, Courses, and Demo Bookings management.
            </p>
          </div>
        </div>

        {/* Quick Return Links */}
        <div className="mt-8 pt-6 border-t border-gray-800 flex flex-wrap gap-4 text-xs text-gray-400">
          <Link to="/" className="hover:text-white transition">
            ← Academy Home
          </Link>
          <span className="text-gray-600">•</span>
          <Link to="/courses" className="hover:text-white transition">
            Courses Catalog
          </Link>
          <span className="text-gray-600">•</span>
          <Link to="/dashboard" className="hover:text-white transition">
            Student Portal
          </Link>
        </div>
      </main>
    </div>
  );
}
