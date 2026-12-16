import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { apiPost } from "../../services/apiClient";

export default function AdminResetPassword() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [resetParams] = useState(() => ({
    uid: searchParams.get("uid") || "",
    token: searchParams.get("token") || "",
  }));

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Immediately strip sensitive reset query parameters from browser history and set no-referrer
  useEffect(() => {
    if (window.location.search) {
      window.history.replaceState({}, "", window.location.pathname);
    }
    const meta = document.createElement("meta");
    meta.name = "referrer";
    meta.content = "no-referrer";
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  const hasValidParams = Boolean(resetParams.uid && resetParams.token);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!hasValidParams) {
      setError("Invalid or incomplete password reset link.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("The new passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiPost("/api/admin/password-reset/confirm/", {
        uid: resetParams.uid,
        token: resetParams.token,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setSuccessMsg(data?.detail || "Administrator password has been reset.");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => {
        navigate("/admin-portal/login", { replace: true });
      }, 1800);
    } catch (err) {
      setError(err.message || "This password reset link is invalid or has expired.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-scale min-h-screen bg-gradient-to-br from-gray-900 via-slate-900 to-gray-800 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-6 bg-gray-800/90 backdrop-blur-md p-8 sm:p-10 rounded-2xl shadow-2xl border border-gray-700">
        <div className="text-center">
          <Link to="/" className="inline-block mb-3">
            <img
              src="/images/logo.png"
              alt="English World Academy Logo"
              className="h-14 w-auto mx-auto object-contain bg-white rounded-lg p-1.5 shadow"
            />
          </Link>
          <span className="inline-block px-3 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-semibold rounded-full uppercase tracking-wider mb-2">
            Administrator Recovery
          </span>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            Set New Admin Password
          </h1>
        </div>

        {!hasValidParams && !successMsg && (
          <div className="p-3.5 bg-red-950/60 border border-red-800 text-red-200 text-sm rounded-lg" role="alert">
            This password reset link is incomplete or invalid. Please request a new reset link.
          </div>
        )}

        {error && (
          <div className="p-3.5 bg-red-950/60 border border-red-800 text-red-200 text-sm rounded-lg" role="alert">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 bg-emerald-950/60 border border-emerald-700 text-emerald-200 text-sm rounded-lg" role="status">
            {successMsg}
          </div>
        )}

        {hasValidParams && !successMsg && (
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="admin-new-pw" className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
                New Password
              </label>
              <input
                id="admin-new-pw"
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter a strong password"
                className="w-full px-3.5 py-2.5 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-400 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-confirm-pw" className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
                Confirm New Password
              </label>
              <input
                id="admin-confirm-pw"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-3.5 py-2.5 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-400 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-lg shadow-lg text-sm font-bold text-gray-900 bg-amber-400 hover:bg-amber-300 transition disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "Updating Password..." : "Reset Administrator Password"}
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-gray-700/80 text-center text-sm text-gray-400">
          <Link to="/admin-portal/login" className="text-amber-400 hover:underline font-semibold">
            ← Back to Administrator Login
          </Link>
        </div>
      </div>
    </div>
  );
}
