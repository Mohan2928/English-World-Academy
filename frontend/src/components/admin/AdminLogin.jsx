import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAdminAuth } from "../../context/AdminAuthContext";
import { adminLoginSchema, validateForm } from "../../schemas";

export default function AdminLogin() {
  const { admin, login } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const from = location.state?.from?.pathname || "/admin-portal";

  useEffect(() => {
    if (admin) {
      navigate(from, { replace: true });
    }
  }, [admin, navigate, from]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const validation = validateForm(adminLoginSchema, { username, password });
    if (!validation.success) {
      setError(validation.error);
      return;
    }

    setLoading(true);

    try {
      await login(validation.data.username, validation.data.password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || "Invalid administrator credentials or privileges.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-scale min-h-screen bg-gradient-to-br from-gray-900 via-slate-900 to-gray-800 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-gray-800/90 backdrop-blur-md p-8 sm:p-10 rounded-2xl shadow-2xl border border-gray-700">
        <div className="text-center">
          <Link to="/" className="inline-block mb-3">
            <img
              src="/images/logo.png"
              alt="English World Academy Logo"
              className="h-16 w-auto mx-auto object-contain bg-white rounded-lg p-1.5 shadow"
            />
          </Link>
          <span className="inline-block px-3 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-semibold rounded-full uppercase tracking-wider mb-2">
            Restricted Access
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Administrator Portal
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-gray-400">
            Sign in with authorized staff or superuser credentials
          </p>
        </div>

        {error && (
          <div
            className="p-3.5 bg-red-950/60 border border-red-800 text-red-200 text-sm rounded-lg flex items-start gap-2.5"
            role="alert"
          >
            <i className="bi bi-shield-x text-red-400 text-lg mt-0.5"></i>
            <div>
              <p className="font-semibold text-xs uppercase tracking-wider text-red-400">Authentication Failed</p>
              <p className="text-sm mt-0.5">{error}</p>
            </div>
          </div>
        )}

        <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
          <div>
            <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
              Admin Username or Email
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500">
                <i className="bi bi-person-fill"></i>
              </span>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin username"
                className="w-full pl-10 pr-3 py-2.5 bg-gray-900 border border-gray-700 rounded-lg text-white text-sm placeholder-gray-500 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
              Security Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-500">
                <i className="bi bi-shield-lock-fill"></i>
              </span>
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full pl-10 pr-10 py-2.5 bg-gray-900 border border-gray-700 rounded-lg text-white text-sm placeholder-gray-500 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-200 cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                <i className={`bi ${showPassword ? "bi-eye-slash" : "bi-eye"}`}></i>
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-lg text-sm font-bold text-gray-900 bg-amber-400 hover:bg-amber-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-amber-400 transition duration-150 disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4 text-gray-900" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" strokeWidth="4" stroke="currentColor" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                Authenticating...
              </span>
            ) : (
              "Authorize & Enter Portal"
            )}
          </button>

          <div className="text-right">
            <Link
              to="/admin-portal/forgot-password"
              className="text-xs font-semibold text-amber-400 hover:text-amber-300 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
        </form>

        <div className="pt-4 border-t border-gray-700/80 text-center text-xs text-gray-400 space-y-2">
          <p className="flex items-center justify-center gap-1.5 text-gray-500">
            <i className="bi bi-shield-check text-green-500"></i> Role-Based Access Control Active
          </p>
          <p>
            <Link to="/" className="text-gray-400 hover:text-white transition underline">
              ← Return to Academy Website
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
