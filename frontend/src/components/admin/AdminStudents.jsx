import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useAdminStudents, queryKeys } from "../../hooks/queries";
import { useQueryClient } from "@tanstack/react-query";

function getCookie(name) {
  const prefix = `${name}=`;
  const item = document.cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(prefix));
  return item ? decodeURIComponent(item.slice(prefix.length)) : "";
}

async function getCsrfToken() {
  await fetch("/api/csrf/", { credentials: "include" });
  return getCookie("csrftoken");
}

export default function AdminStudents() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [deactivating, setDeactivating] = useState(false);
  const [activatingId, setActivatingId] = useState(null);

  // TanStack Query for paginated students list
  const {
    data: studentsData,
    isLoading: loading,
    error: queryError,
    refetch: fetchStudents,
  } = useAdminStudents({
    page,
    search,
    is_active: statusFilter,
  });

  const students = studentsData?.results || [];
  const count = studentsData?.count || 0;
  const next = studentsData?.next;
  const previous = studentsData?.previous;
  const error = queryError?.message || "";

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput);
  };

  const handleFilterChange = (e) => {
    setStatusFilter(e.target.value);
    setPage(1);
  };

  const handleClear = () => {
    setSearchInput("");
    setSearch("");
    setStatusFilter("");
    setPage(1);
  };

  const confirmDeactivate = (student) => {
    setActionError("");
    setActionSuccess("");
    setDeactivateTarget(student);
  };

  const performDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    setActionError("");
    setActionSuccess("");
    try {
      const csrf = await getCsrfToken();
      const res = await fetch(`/api/admin/students/${deactivateTarget.id}/`, {
        method: "DELETE",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrf,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || "Failed to deactivate student.");
      }
      setActionSuccess(`Student account for "${deactivateTarget.full_name}" deactivated successfully.`);
      setDeactivateTarget(null);
      await fetchStudents();
      queryClient.invalidateQueries({ queryKey: ["admin", "students"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats });
    } catch (err) {
      setActionError(err.message || "Unable to deactivate student.");
    } finally {
      setDeactivating(false);
    }
  };

  const performActivate = async (student) => {
    setActionError("");
    setActionSuccess("");
    setActivatingId(student.id);
    try {
      const csrf = await getCsrfToken();
      const res = await fetch(`/api/admin/students/${student.id}/`, {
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
        throw new Error(data.detail || "Failed to activate student.");
      }
      setActionSuccess(`Student account for "${student.full_name}" activated successfully.`);
      await fetchStudents();
      queryClient.invalidateQueries({ queryKey: ["admin", "students"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats });
    } catch (err) {
      setActionError(err.message || "Unable to activate student.");
    } finally {
      setActivatingId(null);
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-gray-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Student Management
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            View, search, filter, and manage registered student account statuses.
          </p>
        </div>
        <div className="text-sm text-gray-400">
          Total: <span className="text-white font-semibold">{count}</span>
        </div>
      </div>

      <form onSubmit={handleSearchSubmit} className="flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <i className="bi bi-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"></i>
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name, email, or phone"
            className="w-full pl-10 pr-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-500 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={statusFilter}
            onChange={handleFilterChange}
            className="px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:ring-2 focus:ring-amber-500 focus:outline-none cursor-pointer"
            aria-label="Filter students by status"
          >
            <option value="">All Accounts</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>
          <button
            type="submit"
            className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold rounded-lg text-sm transition cursor-pointer"
          >
            Search
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 rounded-lg text-sm font-semibold transition cursor-pointer"
          >
            Clear
          </button>
        </div>
      </form>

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

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center">
          <svg className="animate-spin h-10 w-10 text-amber-500 mb-4" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" strokeWidth="4" stroke="currentColor" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
          </svg>
          <p className="text-gray-400 text-sm">Loading students...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-950/40 border border-red-800 rounded-xl text-center">
          <i className="bi bi-exclamation-triangle text-3xl text-red-400 mb-2 block"></i>
          <p className="text-red-200 font-semibold mb-3">{error}</p>
          <button
            onClick={fetchStudents}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : students.length === 0 ? (
        <div className="py-16 text-center bg-gray-800/50 border border-gray-700 rounded-xl">
          <i className="bi bi-people text-4xl text-gray-500 mb-3 block"></i>
          <p className="text-gray-300 font-semibold">No students found.</p>
          <p className="text-gray-500 text-sm mt-1">
            {search || statusFilter ? "Try adjusting your search or filter." : "Registered students will appear here."}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto bg-gray-800 border border-gray-700 rounded-xl">
            <table className="min-w-full divide-y divide-gray-700 text-sm">
              <thead className="bg-gray-800/80">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-gray-300">ID</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-300">Name</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-300">Email</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-300">Phone</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-300">Registered</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-300">Status</th>
                  <th className="px-4 py-3 text-right font-semibold text-gray-300">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700/80">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-700/30">
                    <td className="px-4 py-3 text-gray-400 font-mono text-xs">#{s.id}</td>
                    <td className="px-4 py-3 text-white font-medium">{s.full_name}</td>
                    <td className="px-4 py-3 text-gray-300">{s.email}</td>
                    <td className="px-4 py-3 text-gray-300">{s.phone || "—"}</td>
                    <td className="px-4 py-3 text-gray-400 text-xs">{formatDate(s.registration_date)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          s.is_active ? "bg-green-500/20 text-green-400" : "bg-gray-600/40 text-gray-300"
                        }`}
                      >
                        {s.is_active ? "Active" : "Deactivated"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link
                          to={`/admin-portal/students/${s.id}`}
                          className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-xs font-semibold transition"
                        >
                          View
                        </Link>
                        {s.is_active ? (
                          <button
                            type="button"
                            onClick={() => confirmDeactivate(s)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer bg-red-600/80 hover:bg-red-600 text-white"
                          >
                            Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={activatingId === s.id}
                            onClick={() => performActivate(s)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer bg-green-600/80 hover:bg-green-600 disabled:opacity-50 text-white"
                          >
                            {activatingId === s.id ? "Activating..." : "Activate"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-4">
            {students.map((s) => (
              <div key={s.id} className="bg-gray-800 border border-gray-700 rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-white font-semibold">{s.full_name}</p>
                    <p className="text-xs text-gray-400 font-mono">ID #{s.id}</p>
                  </div>
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      s.is_active ? "bg-green-500/20 text-green-400" : "bg-gray-600/40 text-gray-300"
                    }`}
                  >
                    {s.is_active ? "Active" : "Deactivated"}
                  </span>
                </div>
                <div className="text-sm text-gray-300 space-y-1">
                  <p><span className="text-gray-500">Email:</span> {s.email}</p>
                  <p><span className="text-gray-500">Phone:</span> {s.phone || "—"}</p>
                  <p><span className="text-gray-500">Registered:</span> {formatDate(s.registration_date)}</p>
                </div>
                <div className="flex gap-2 pt-1">
                  <Link
                    to={`/admin-portal/students/${s.id}`}
                    className="flex-1 text-center px-3 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-sm font-semibold transition"
                  >
                    View Details
                  </Link>
                  {s.is_active ? (
                    <button
                      type="button"
                      onClick={() => confirmDeactivate(s)}
                      className="flex-1 px-3 py-2 rounded-lg text-sm font-semibold transition cursor-pointer bg-red-600/80 hover:bg-red-600 text-white"
                    >
                      Deactivate
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={activatingId === s.id}
                      onClick={() => performActivate(s)}
                      className="flex-1 px-3 py-2 rounded-lg text-sm font-semibold transition cursor-pointer bg-green-600/80 hover:bg-green-600 disabled:opacity-50 text-white"
                    >
                      {activatingId === s.id ? "Activating..." : "Activate"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            <p className="text-xs text-gray-400">
              Page {page} • {students.length} shown
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!previous || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed text-gray-200 border border-gray-700 rounded-lg text-sm font-semibold transition cursor-pointer"
              >
                ← Previous
              </button>
              <button
                type="button"
                disabled={!next || loading}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed text-gray-200 border border-gray-700 rounded-lg text-sm font-semibold transition cursor-pointer"
              >
                Next →
              </button>
            </div>
          </div>
        </>
      )}

      {deactivateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="bg-gray-800 border border-gray-700 rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center">
                <i className="bi bi-person-dash text-lg"></i>
              </div>
              <h3 className="text-lg font-bold text-white">Confirm Deactivation</h3>
            </div>
            <p className="text-sm text-gray-300 mb-1">
              Deactivate <span className="font-semibold text-white">{deactivateTarget.full_name}</span> (#{deactivateTarget.id})?
            </p>
            <p className="text-xs text-gray-400 mb-5">
              This will disable their login by setting the account inactive. Student profile and enrollment records will be preserved. This action can be reversed by reactivating the account at any time.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeactivateTarget(null)}
                disabled={deactivating}
                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-lg text-sm font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={performDeactivate}
                disabled={deactivating}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition disabled:opacity-60 cursor-pointer"
              >
                {deactivating ? "Deactivating..." : "Yes, Deactivate"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
