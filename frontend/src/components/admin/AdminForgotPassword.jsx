import React, { useState } from "react";
import { Link } from "react-router-dom";
import { apiPost } from "../../services/apiClient";

export default function AdminForgotPassword() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !cleaned.includes("@")) {
      setError("Please enter a valid administrator email address.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiPost("/api/admin/password-reset/", { email: cleaned });
      setSuccessMsg(
        data?.detail ||
          "If an administrator account matches that email, password reset instructions have been sent."
      );
      setEmail("");
    } catch (err) {
      setError(err.message || "Unable to process password reset request.");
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
            Forgot Admin Password
          </h1>
          <p className="mt-2 text-sm text-gray-400">
            Enter your administrator email address to receive a single-use password reset link.
          </p>
        </div>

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

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="admin-reset-email" className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
              Administrator Email
            </label>
            <input
              id="admin-reset-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@englishworldacademy.com"
              className="w-full px-3.5 py-2.5 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-500 text-sm focus:ring-2 focus:ring-amber-400 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 rounded-lg shadow-lg text-sm font-bold text-gray-900 bg-amber-400 hover:bg-amber-300 transition disabled:opacity-60 cursor-pointer"
          >
            {submitting ? "Sending Instructions..." : "Send Reset Instructions"}
          </button>
        </form>

        <div className="pt-4 border-t border-gray-700/80 text-center text-sm text-gray-400">
          <Link to="/admin-portal/login" className="text-amber-400 hover:underline font-semibold">
            ← Back to Administrator Login
          </Link>
        </div>
      </div>
    </div>
  );
}
