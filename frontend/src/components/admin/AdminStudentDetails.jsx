import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiPost, resolveApiUrl } from "../../services/apiClient";

function getCookie(name) {
  const prefix = `${name}=`;
  const item = document.cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(prefix));
  return item ? decodeURIComponent(item.slice(prefix.length)) : "";
}

async function getCsrfToken() {
  await fetch(resolveApiUrl("/api/csrf/"), { credentials: "include" });
  return getCookie("csrftoken");
}

export default function AdminStudentDetails() {
  const { id } = useParams();
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);

  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [deactivateConfirmOpen, setDeactivateConfirmOpen] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);

  // Admin-managed student password reset state (one-time display, never persisted)
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [issuedTempPassword, setIssuedTempPassword] = useState("");
  const [copiedTempPassword, setCopiedTempPassword] = useState(false);
  const [copyPasswordError, setCopyPasswordError] = useState("");

  const handleCopyTemporaryPassword = async () => {
    try {
      await navigator.clipboard.writeText(issuedTempPassword);
      setCopiedTempPassword(true);
      setCopyPasswordError("");
    } catch {
      setCopiedTempPassword(false);
      setCopyPasswordError("Clipboard access is unavailable. Select and copy the temporary password manually.");
    }
  };

  const handleResetStudentPassword = async () => {
    setResettingPassword(true);
    setActionError("");
    setActionSuccess("");
    setIssuedTempPassword("");
    setCopiedTempPassword(false);
    setCopyPasswordError("");
    try {
      const data = await apiPost(`/api/admin/students/${id}/reset-password/`, {});
      setIssuedTempPassword(data?.temporary_password || "");
      setActionSuccess(data?.detail || "Temporary password generated.");
      setResetConfirmOpen(false);
    } catch (err) {
      setActionError(err.message || "Unable to reset student password.");
      setResetConfirmOpen(false);
    } finally {
      setResettingPassword(false);
    }
  };

  const fetchStudent = useCallback(async () => {
    setLoading(true);
    setError("");
    setNotFound(false);
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/students/${id}/`), { credentials: "include" });
      if (res.status === 404) {
        setNotFound(true);
        setStudent(null);
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Unable to load student details.");
      }
      const data = await res.json();
      setStudent(data);
    } catch (err) {
      setError(err.message || "Failed to fetch student details.");
      setStudent(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchStudent();
  }, [fetchStudent]);

  const handleActivate = async () => {
    setStatusUpdating(true);
    setActionError("");
    setActionSuccess("");
    try {
      const csrf = await getCsrfToken();
      const res = await fetch(resolveApiUrl(`/api/admin/students/${id}/`), {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrf,
        },
        body: JSON.stringify({ is_active: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || "Failed to activate student account.");
      }
      setActionSuccess("Student account activated successfully.");
      await fetchStudent();
    } catch (err) {
      setActionError(err.message || "Unable to activate student account.");
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleDeactivate = async () => {
    setStatusUpdating(true);
    setActionError("");
    setActionSuccess("");
    try {
      const csrf = await getCsrfToken();
      const res = await fetch(resolveApiUrl(`/api/admin/students/${id}/`), {
        method: "DELETE",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrf,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || "Failed to deactivate student account.");
      }
      setActionSuccess("Student account deactivated successfully.");
      setDeactivateConfirmOpen(false);
      await fetchStudent();
    } catch (err) {
      setActionError(err.message || "Unable to deactivate student account.");
    } finally {
      setStatusUpdating(false);
    }
  };

  const formatDate = (value) => {
    if (!value) return "—";
    try {
      return new Date(value).toLocaleString();
    } catch {
      return String(value);
    }
  };

  const statusBadge = (status) => {
    const base = "inline-block px-2.5 py-0.5 rounded-full text-xs font-bold uppercase";
    if (status === "approved") return `${base} bg-green-500/20 text-green-400`;
    if (status === "pending") return `${base} bg-amber-500/20 text-amber-400`;
    if (status === "rejected") return `${base} bg-red-500/20 text-red-400`;
    return `${base} bg-gray-600/40 text-gray-300`;
  };

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center">
        <svg className="animate-spin h-10 w-10 text-amber-500 mb-4" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" strokeWidth="4" stroke="currentColor" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
        </svg>
        <p className="text-gray-400 text-sm">Loading student details...</p>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="max-w-xl mx-auto py-12 text-center">
        <div className="w-16 h-16 rounded-2xl bg-gray-800 text-gray-400 flex items-center justify-center text-3xl mx-auto mb-4 border border-gray-700">
          <i className="bi bi-person-x"></i>
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Student Not Found</h2>
        <p className="text-gray-400 text-sm mb-6">The requested student record does not exist.</p>
        <Link
          to="/admin-portal/students"
          className="inline-flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-amber-400 border border-gray-700 rounded-lg text-sm font-semibold transition"
        >
          ← Back to Students
        </Link>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-950/40 border border-red-800 rounded-xl text-center max-w-xl mx-auto">
        <i className="bi bi-exclamation-triangle text-3xl text-red-400 mb-2 block"></i>
        <p className="text-red-200 font-semibold mb-3">{error}</p>
        <div className="flex justify-center gap-2">
          <button
            onClick={fetchStudent}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition cursor-pointer"
          >
            Retry
          </button>
          <Link
            to="/admin-portal/students"
            className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 rounded-lg text-sm font-semibold transition"
          >
            Back
          </Link>
        </div>
      </div>
    );
  }

  if (!student) return null;

  const enrollments = Array.isArray(student.enrollments) ? student.enrollments : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-gray-800">
        <div>
          <Link
            to="/admin-portal/students"
            className="text-xs font-semibold text-amber-400 hover:underline inline-flex items-center gap-1 mb-2"
          >
            <i className="bi bi-arrow-left"></i> Back to Students
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            {student.full_name}
          </h1>
          <p className="text-sm text-gray-400 mt-1">Student ID #{student.id}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
              student.is_active ? "bg-green-500/20 text-green-400" : "bg-gray-600/40 text-gray-300"
            }`}
          >
            {student.is_active ? "Active Account" : "Deactivated"}
          </span>
          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="px-3 py-1.5 bg-amber-500/90 hover:bg-amber-400 text-gray-900 rounded-lg text-xs font-bold transition cursor-pointer"
          >
            Reset Password
          </button>
          {student.is_active ? (
            <button
              type="button"
              onClick={() => setDeactivateConfirmOpen(true)}
              className="px-3 py-1.5 bg-red-600/80 hover:bg-red-600 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              Deactivate
            </button>
          ) : (
            <button
              type="button"
              disabled={statusUpdating}
              onClick={handleActivate}
              className="px-3 py-1.5 bg-green-600/80 hover:bg-green-600 text-white rounded-lg text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
            >
              {statusUpdating ? "Activating..." : "Activate"}
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <div className="p-3 bg-red-950/40 border border-red-800 text-red-200 rounded-lg text-sm flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError("")} className="text-red-400 hover:text-red-200 cursor-pointer">
            <i className="bi bi-x-lg"></i>
          </button>
        </div>
      )}

      {actionSuccess && (
        <div className="p-3 bg-green-950/40 border border-green-800 text-green-200 rounded-lg text-sm flex items-center justify-between gap-2">
          <span>{actionSuccess}</span>
          <button type="button" onClick={() => setActionSuccess("")} className="text-green-400 hover:text-green-200 cursor-pointer">
            <i className="bi bi-x-lg"></i>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 lg:col-span-1 space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <i className="bi bi-person-badge text-amber-400"></i> Profile Details
          </h2>
          <div className="space-y-3 text-sm">
            <div>
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Full Name</p>
              <p className="text-gray-100">{student.full_name || "—"}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Email</p>
              <p className="text-gray-100 break-all">{student.email || "—"}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Phone</p>
              <p className="text-gray-100">{student.phone || "—"}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Registration Date</p>
              <p className="text-gray-100">{formatDate(student.registration_date)}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Account Status</p>
              <div className="flex items-center justify-between mt-1">
                <span className={student.is_active ? "text-green-400 font-semibold" : "text-gray-400 font-semibold"}>
                  {student.is_active ? "Active" : "Deactivated"}
                </span>
              </div>
            </div>
          </div>
          <div className="pt-3 border-t border-gray-700">
            {student.is_active ? (
              <button
                type="button"
                onClick={() => setDeactivateConfirmOpen(true)}
                className="w-full px-3 py-2 bg-red-600/80 hover:bg-red-600 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
              >
                Deactivate Account
              </button>
            ) : (
              <button
                type="button"
                disabled={statusUpdating}
                onClick={handleActivate}
                className="w-full px-3 py-2 bg-green-600/80 hover:bg-green-600 text-white rounded-lg text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
              >
                {statusUpdating ? "Activating..." : "Activate Account"}
              </button>
            )}
          </div>
        </div>

        <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <i className="bi bi-journal-bookmark-fill text-purple-400"></i> Course Enrollment History
            </h2>
            <span className="text-xs text-gray-400">{enrollments.length} record(s)</span>
          </div>

          {enrollments.length === 0 ? (
            <div className="py-10 text-center bg-gray-900/40 rounded-lg border border-dashed border-gray-700">
              <i className="bi bi-journal-x text-3xl text-gray-400 mb-2 block"></i>
              <p className="text-gray-400 text-sm">No enrollment records for this student.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-700 text-sm">
                <thead className="bg-gray-800/80">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold text-gray-300">Enrollment</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-300">Course</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-300">Category</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-300">Enrolled At</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-300">Status</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-300">Admin Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700/80">
                  {enrollments.map((enr) => (
                    <tr key={enr.id} className="hover:bg-gray-700/30">
                      <td className="px-4 py-3 text-gray-400 font-mono text-xs">#{enr.id}</td>
                      <td className="px-4 py-3 text-white font-medium">{enr.course_name || "—"}</td>
                      <td className="px-4 py-3 text-gray-300">{enr.course_category || "—"}</td>
                      <td className="px-4 py-3 text-gray-400 text-xs">{formatDate(enr.enrolled_at)}</td>
                      <td className="px-4 py-3">
                        <span className={statusBadge(enr.status)}>{enr.status}</span>
                      </td>
                      <td className="px-4 py-3 text-gray-300 text-xs max-w-xs">
                        {enr.admin_remarks ? (
                          <span className="line-clamp-2">{enr.admin_remarks}</span>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {issuedTempPassword && (
        <div className="p-4 bg-amber-950/50 border border-amber-600/60 rounded-xl space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-amber-300">
              One-Time Temporary Password (Shown Once)
            </span>
            <button
              type="button"
              onClick={() => {
                setIssuedTempPassword("");
                setCopiedTempPassword(false);
                setCopyPasswordError("");
              }}
              className="text-xs text-amber-200 hover:text-white underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
          <p className="text-xs text-amber-100">
            Share this temporary password securely with {student.full_name}. Their existing sessions have been invalidated and they will be required to change it on next login.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <code className="px-3 py-1.5 rounded bg-gray-900 border border-amber-700 text-amber-300 font-mono text-sm select-all">
              {issuedTempPassword}
            </code>
            <button
              type="button"
              onClick={handleCopyTemporaryPassword}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-gray-900 rounded-lg text-xs font-bold cursor-pointer"
            >
              {copiedTempPassword ? "Copied!" : "Copy Password"}
            </button>
          </div>
          {copyPasswordError && <p className="text-xs text-red-300">{copyPasswordError}</p>}
        </div>
      )}

      {deactivateConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="bg-gray-800 border border-gray-700 rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center">
                <i className="bi bi-person-dash text-lg"></i>
              </div>
              <h3 className="text-lg font-bold text-white">Confirm Deactivation</h3>
            </div>
            <p className="text-sm text-gray-300 mb-1">
              Deactivate <span className="font-semibold text-white">{student.full_name}</span> (#{student.id})?
            </p>
            <p className="text-xs text-gray-400 mb-5">
              This will disable their login by setting the account inactive. Profile and enrollment records will remain preserved. You can reactivate this account at any time.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeactivateConfirmOpen(false)}
                disabled={statusUpdating}
                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-lg text-sm font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeactivate}
                disabled={statusUpdating}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition disabled:opacity-60 cursor-pointer"
              >
                {statusUpdating ? "Deactivating..." : "Yes, Deactivate"}
              </button>
            </div>
          </div>
        </div>
      )}

      {resetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="bg-gray-800 border border-gray-700 rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center">
                <i className="bi bi-key text-lg"></i>
              </div>
              <h3 className="text-lg font-bold text-white">Confirm Student Password Reset</h3>
            </div>
            <p className="text-sm text-gray-300 mb-1">
              Issue a new temporary password for <span className="font-semibold text-white">{student.full_name}</span> (#{student.id})?
            </p>
            <p className="text-xs text-gray-400 mb-5">
              This will immediately invalidate all active sessions for this student and require them to set a new password upon signing in.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                disabled={resettingPassword}
                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-lg text-sm font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetStudentPassword}
                disabled={resettingPassword}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-gray-900 rounded-lg text-sm font-bold transition disabled:opacity-60 cursor-pointer"
              >
                {resettingPassword ? "Resetting..." : "Yes, Reset Password"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
