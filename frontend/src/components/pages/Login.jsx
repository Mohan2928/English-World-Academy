import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { studentLoginSchema, validateForm } from "../../schemas";

export default function Login() {
  const { student, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const from = location.state?.from?.pathname || "/dashboard";

  // Redirect if already logged in
  useEffect(() => {
    if (student) {
      navigate(from, { replace: true });
    }
  }, [student, navigate, from]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const validation = validateForm(studentLoginSchema, form);
    if (!validation.success) {
      setError(validation.error);
      return;
    }

    setSubmitting(true);

    try {
      const result = await login(validation.data.email, validation.data.password);
      const mustChange = result?.must_change_password || result?.student?.must_change_password;
      navigate(mustChange ? "/change-password" : "/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Login failed. Please check your credentials.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-gray-50">
      <div className="max-w-md w-full space-y-8 bg-white p-8 rounded-2xl shadow-lg border border-gray-100">
        <div className="text-center">
          <Link to="/" className="inline-block mb-3">
            <img
              src="/images/logo.png"
              alt="English World Academy Logo"
              className="h-14 w-auto mx-auto object-contain"
            />
          </Link>
          <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">
            Student Login
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Welcome back to English World Academy, Dharwad
          </p>
        </div>

        {error && (
          <div
            className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-start gap-2"
            role="alert"
          >
            <i className="bi bi-exclamation-triangle-fill mt-0.5 text-red-500"></i>
            <span>{error}</span>
          </div>
        )}

        <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email Address
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400">
                <i className="bi bi-envelope"></i>
              </span>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                placeholder="student@example.com"
                className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Password
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400">
                <i className="bi bi-lock"></i>
              </span>
              <input
                type={showPassword ? "text" : "password"}
                required
                value={form.password}
                onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
                placeholder="Enter your password"
                className="w-full pl-10 pr-10 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                <i className={`bi ${showPassword ? "bi-eye-slash" : "bi-eye"}`}></i>
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition duration-150 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                Signing In...
              </span>
            ) : (
              "Sign In to Student Portal"
            )}
          </button>
        </form>

         <div className="pt-4 border-t border-gray-100 text-center text-sm text-gray-600 space-y-2">
          <p className="text-sm text-blue-700 font-medium">
            Forgot your password? Contact English World Academy administration to receive a temporary reset password.
          </p>
          <p className="text-sm text-gray-500">
            Student accounts are created by academy administration.
          </p>
          <p>
            <Link to="/" className="text-sm text-gray-500 hover:underline">
              ← Return to Academy Homepage
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
