import React, { useState } from "react";
import {
  useAdminEnquiries,
  useUpdateEnquiryMutation,
  useDeleteEnquiryMutation,
} from "../../hooks/queries";

const STATUS_OPTIONS = [
  { value: "new", label: "New", color: "bg-amber-500/20 text-amber-400 border-amber-500/30" },
  { value: "in_progress", label: "In Progress", color: "bg-blue-500/20 text-blue-400 border-blue-500/30" },
  { value: "resolved", label: "Resolved", color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" },
  { value: "archived", label: "Archived", color: "bg-gray-700/60 text-gray-400 border-gray-600" },
];

export default function AdminEnquiries() {
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [actionSuccess, setActionSuccess] = useState("");
  const [actionError, setActionError] = useState("");

  // Filters & Search
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [typeFilter, setTypeFilter] = useState("all"); // 'all' | 'demo' | 'general'
  const [statusFilter, setStatusFilter] = useState("");

  // TanStack Query for enquiries list
  const {
    data: enquiryData,
    isLoading: loading,
    error: queryError,
    refetch: fetchEnquiries,
  } = useAdminEnquiries({
    page,
    search,
    type: typeFilter,
    status: statusFilter,
  });

  const enquiries = enquiryData?.results || [];
  const count = enquiryData?.count || 0;
  const next = enquiryData?.next;
  const previous = enquiryData?.previous;
  const error = queryError?.message || "";

  // TanStack Mutations
  const updateMutation = useUpdateEnquiryMutation();
  const deleteMutation = useDeleteEnquiryMutation();

  // Detail Modal State
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [draftStatus, setDraftStatus] = useState("new");
  const [draftNotes, setDraftNotes] = useState("");
  const savingDetail = updateMutation.isPending;

  // Delete Confirmation State
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const deleting = deleteMutation.isPending;

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput);
  };

  const handleClearFilters = () => {
    setSearchInput("");
    setSearch("");
    setTypeFilter("all");
    setStatusFilter("");
    setPage(1);
  };

  const openDetailModal = (enq) => {
    setSelectedEnquiry(enq);
    setDraftStatus(enq.status || "new");
    setDraftNotes(enq.admin_notes || "");
    setActionError("");
    setActionSuccess("");
  };

  const closeDetailModal = () => {
    setSelectedEnquiry(null);
  };

  const handleSaveDetail = async (e) => {
    e?.preventDefault();
    if (!selectedEnquiry) return;

    setActionError("");
    setActionSuccess("");

    updateMutation.mutate(
      {
        id: selectedEnquiry.id,
        status: draftStatus,
        admin_notes: draftNotes,
      },
      {
        onSuccess: (updated) => {
          setSelectedEnquiry(updated);
          setActionSuccess("Enquiry updated successfully.");
          setTimeout(() => setActionSuccess(""), 4000);
        },
        onError: (err) => {
          setActionError(err.message || "Failed to save changes.");
        },
      }
    );
  };

  const handleDeleteEnquiry = async () => {
    if (!deleteConfirmId) return;

    setActionError("");

    deleteMutation.mutate(deleteConfirmId, {
      onSuccess: () => {
        setDeleteConfirmId(null);
        if (selectedEnquiry?.id === deleteConfirmId) {
          setSelectedEnquiry(null);
        }
        setActionSuccess("Enquiry record deleted successfully.");
        setTimeout(() => setActionSuccess(""), 4000);
      },
      onError: (err) => {
        setActionError(err.message || "Delete operation failed.");
      },
    });
  };

  const getStatusBadge = (status) => {
    const opt = STATUS_OPTIONS.find((s) => s.value === status) || {
      label: status,
      color: "bg-gray-700 text-gray-300",
    };
    return (
      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${opt.color}`}>
        {opt.label}
      </span>
    );
  };

  const totalPages = Math.ceil(count / pageSize) || 1;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-gray-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <i className="bi bi-envelope-paper-fill text-sky-400"></i>
            Contact & Demo Requests
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Triage, follow up, and manage student course enquiries and demo class bookings.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              fetchEnquiries();
              setActionSuccess("Enquiries refreshed.");
              setTimeout(() => setActionSuccess(""), 3000);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-semibold rounded-lg border border-gray-700 transition cursor-pointer"
          >
            <i className="bi bi-arrow-clockwise"></i> Refresh
          </button>
        </div>
      </div>

      {/* Global Action Feedback Banners */}
      {actionSuccess && (
        <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-2">
            <i className="bi bi-check-circle-fill"></i>
            <span>{actionSuccess}</span>
          </div>
          <button onClick={() => setActionSuccess("")} className="text-emerald-400 hover:text-white">
            <i className="bi bi-x"></i>
          </button>
        </div>
      )}

      {actionError && (
        <div className="p-3.5 bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-2">
            <i className="bi bi-exclamation-triangle-fill"></i>
            <span>{actionError}</span>
          </div>
          <button onClick={() => setActionError("")} className="text-red-400 hover:text-white">
            <i className="bi bi-x"></i>
          </button>
        </div>
      )}

      {/* Search and Filters Bar */}
      <div className="bg-gray-800/90 border border-gray-700 rounded-xl p-4 sm:p-5 space-y-4 shadow-lg">
        <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <i className="bi bi-search absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"></i>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by prospect name, email, phone, or message text..."
              className="w-full pl-10 pr-4 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-400 focus:outline-none focus:border-sky-500"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white font-semibold text-sm rounded-lg transition cursor-pointer flex items-center justify-center gap-2"
          >
            <i className="bi bi-funnel"></i> Search
          </button>
          {(search || typeFilter !== "all" || statusFilter) && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="px-3.5 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 font-medium text-sm rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5"
            >
              <i className="bi bi-x-circle"></i> Reset
            </button>
          )}
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-700/60">
          {/* Type Filter Pills */}
          <div className="flex items-center gap-1.5 bg-gray-900/80 p-1 rounded-lg border border-gray-700/70">
            <button
              type="button"
              onClick={() => { setTypeFilter("all"); setPage(1); }}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition cursor-pointer ${
                typeFilter === "all" ? "bg-sky-500 text-gray-950 font-bold" : "text-gray-400 hover:text-white"
              }`}
            >
              All Types
            </button>
            <button
              type="button"
              onClick={() => { setTypeFilter("demo"); setPage(1); }}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition cursor-pointer flex items-center gap-1.5 ${
                typeFilter === "demo" ? "bg-sky-500 text-gray-950 font-bold" : "text-gray-400 hover:text-white"
              }`}
            >
              <i className="bi bi-calendar-check"></i> Demo Requests
            </button>
            <button
              type="button"
              onClick={() => { setTypeFilter("general"); setPage(1); }}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition cursor-pointer flex items-center gap-1.5 ${
                typeFilter === "general" ? "bg-sky-500 text-gray-950 font-bold" : "text-gray-400 hover:text-white"
              }`}
            >
              <i className="bi bi-chat-dots"></i> General
            </button>
          </div>

          {/* Status Filter Dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-gray-400">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-sky-500"
            >
              <option value="">All Statuses</option>
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Table / List Content */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden shadow-lg">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center">
            <svg className="animate-spin h-8 w-8 text-sky-400 mb-3" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" strokeWidth="4" stroke="currentColor" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
            </svg>
            <p className="text-gray-400 text-sm">Loading enquiry records...</p>
          </div>
        ) : error ? (
          <div className="p-8 text-center text-red-400 space-y-2">
            <i className="bi bi-exclamation-circle text-2xl"></i>
            <p className="font-medium text-sm">{error}</p>
            <button
              onClick={fetchEnquiries}
              className="mt-2 px-3 py-1.5 bg-gray-700 text-xs text-white rounded hover:bg-gray-600 transition"
            >
              Try Again
            </button>
          </div>
        ) : enquiries.length === 0 ? (
          <div className="py-16 text-center text-gray-400 space-y-2">
            <i className="bi bi-inbox text-4xl text-gray-400"></i>
            <p className="text-base font-semibold text-gray-300">No enquiries found</p>
            <p className="text-xs text-gray-400">
              {search || typeFilter !== "all" || statusFilter
                ? "Try adjusting your search criteria or resetting filters."
                : "No incoming contact or demo requests have been received yet."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-300">
              <thead className="bg-gray-900/80 text-gray-400 uppercase text-sm font-bold tracking-wider border-b border-gray-700">
                <tr>
                  <th className="px-5 py-3.5">Prospect</th>
                  <th className="px-5 py-3.5">Contact Details</th>
                  <th className="px-5 py-3.5">Type & Message Preview</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Date Received</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700/70">
                {enquiries.map((enq) => (
                  <tr key={enq.id} className="hover:bg-gray-700/40 transition">
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="font-bold text-white text-sm">{enq.full_name}</div>
                      {enq.admin_notes && (
                        <div className="text-sm text-amber-400/90 flex items-center gap-1 mt-0.5" title={enq.admin_notes}>
                          <i className="bi bi-sticky-fill"></i> Has admin notes
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="space-y-1.5 text-xs">
                        <div>
                          <a
                            href={`tel:${enq.phone ? enq.phone.replace(/\s+/g, "") : ""}`}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 hover:text-sky-300 font-medium transition cursor-pointer"
                            title={`Call ${enq.phone}`}
                          >
                            <i className="bi bi-telephone-fill text-sm"></i>
                            <span className="hover:underline">{enq.phone}</span>
                          </a>
                        </div>
                        <div>
                          <a
                            href={`mailto:${enq.email}`}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-gray-700/50 hover:bg-gray-700 text-gray-300 hover:text-white font-normal transition cursor-pointer"
                            title={`Email ${enq.email}`}
                          >
                            <i className="bi bi-envelope-fill text-sm text-gray-400"></i>
                            <span className="hover:underline truncate max-w-[180px] sm:max-w-none">{enq.email}</span>
                          </a>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="space-y-1 max-w-md">
                        {enq.is_demo ? (
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2 py-0.5 rounded text-sm font-extrabold bg-sky-500/20 text-sky-300 border border-sky-500/30 uppercase tracking-wide">
                              <i className="bi bi-calendar-check me-1"></i> Demo Request
                            </span>
                            {enq.demo_course && (
                              <span className="text-xs text-amber-400 font-medium">
                                {enq.demo_course}
                              </span>
                            )}
                            {enq.demo_batch && (
                              <span className="text-sm text-gray-400">
                                • {enq.demo_batch}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm font-medium text-gray-400">
                            General Contact
                          </span>
                        )}
                        <p className="text-xs text-gray-400 line-clamp-1 truncate">
                          {enq.message}
                        </p>
                      </div>
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap">
                      {getStatusBadge(enq.status)}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap text-xs text-gray-400">
                      <div>{new Date(enq.created_at).toLocaleDateString()}</div>
                      <div className="text-sm text-gray-400">
                        {new Date(enq.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openDetailModal(enq)}
                          className="px-3 py-1.5 bg-gray-700/80 hover:bg-gray-600 text-white rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5"
                        >
                          <i className="bi bi-eye"></i> View & Triage
                        </button>
                        <button
                          onClick={() => setDeleteConfirmId(enq.id)}
                          className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition cursor-pointer"
                          title="Delete Enquiry"
                        >
                          <i className="bi bi-trash"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {count > 0 && (
          <div className="px-5 py-3.5 bg-gray-900/60 border-t border-gray-700 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-400">
            <div>
              Showing <span className="font-semibold text-white">{(page - 1) * pageSize + 1}</span> to{" "}
              <span className="font-semibold text-white">
                {Math.min(page * pageSize, count)}
              </span>{" "}
              of <span className="font-semibold text-white">{count}</span> enquiries
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={!previous || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-lg border border-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                Previous
              </button>
              <span className="px-2 font-medium">
                Page {page} of {totalPages}
              </span>
              <button
                disabled={!next || loading}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-lg border border-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Enquiry Details Modal */}
      {selectedEnquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs overflow-y-auto">
          <div className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-gray-800 flex items-center justify-between bg-gray-850">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center text-lg">
                  <i className={`bi ${selectedEnquiry.is_demo ? "bi-calendar-check" : "bi-envelope"}`}></i>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    {selectedEnquiry.full_name}
                    {selectedEnquiry.is_demo && (
                      <span className="px-2 py-0.5 rounded text-sm font-extrabold bg-sky-500/20 text-sky-300 border border-sky-500/30 uppercase">
                        Demo Request
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-gray-400">
                    Received on {new Date(selectedEnquiry.created_at).toLocaleString()}
                  </p>
                </div>
              </div>
              <button
                onClick={closeDetailModal}
                className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-gray-800 transition cursor-pointer"
              >
                <i className="bi bi-x-lg text-lg"></i>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-sm">
              {/* Quick Contact Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-gray-800/80 rounded-xl border border-gray-700/80">
                <div>
                  <span className="text-sm uppercase font-bold text-gray-400 tracking-wider block mb-1">
                    Phone / WhatsApp
                  </span>
                  <a
                    href={`tel:${selectedEnquiry.phone ? selectedEnquiry.phone.replace(/\s+/g, "") : ""}`}
                    className="inline-flex items-center gap-2 px-3 py-2 bg-gray-700/80 hover:bg-gray-700 text-sky-400 hover:text-sky-300 font-semibold rounded-lg text-xs transition cursor-pointer hover:underline"
                    title={`Call ${selectedEnquiry.phone}`}
                  >
                    <i className="bi bi-telephone-fill"></i> {selectedEnquiry.phone}
                  </a>
                </div>
                <div>
                  <span className="text-sm uppercase font-bold text-gray-400 tracking-wider block mb-1">
                    Email Address
                  </span>
                  <a
                    href={`mailto:${selectedEnquiry.email}`}
                    className="inline-flex items-center gap-2 px-3 py-2 bg-gray-700/80 hover:bg-gray-700 text-gray-200 hover:text-white font-medium rounded-lg text-xs transition cursor-pointer hover:underline"
                    title={`Send email to ${selectedEnquiry.email}`}
                  >
                    <i className="bi bi-envelope-fill text-amber-400"></i> {selectedEnquiry.email}
                  </a>
                </div>
              </div>

              {/* Structured Demo Details if Demo Request */}
              {selectedEnquiry.is_demo ? (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-2">
                    <i className="bi bi-bookmark-star-fill"></i> Demo Class Specifications
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-sky-950/20 border border-sky-800/40 rounded-xl">
                    <div>
                      <span className="text-xs text-gray-400 block font-medium">Interested Course</span>
                      <span className="text-sm font-bold text-white">
                        {selectedEnquiry.demo_course || "Spoken English"}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-gray-400 block font-medium">Preferred Timing / Batch</span>
                      <span className="text-sm font-bold text-white">
                        {selectedEnquiry.demo_batch || "Not specified"}
                      </span>
                    </div>
                    <div className="sm:col-span-2 pt-2 border-t border-sky-900/40">
                      <span className="text-xs text-gray-400 block font-medium">Student Notes / Message</span>
                      <p className="text-xs text-gray-200 mt-1 whitespace-pre-wrap">
                        {selectedEnquiry.demo_notes || "No special requirements noted."}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    Message Content
                  </h4>
                  <div className="p-4 bg-gray-800 rounded-xl border border-gray-700 text-gray-200 text-sm whitespace-pre-wrap">
                    {selectedEnquiry.message}
                  </div>
                </div>
              )}

              {/* Status & Resolution Info */}
              <div className="p-4 bg-gray-800/80 rounded-xl border border-gray-700/80 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-300">
                    Enquiry Follow-Up Status
                  </label>
                  {selectedEnquiry.resolved_at && (
                    <span className="text-sm text-emerald-400 font-medium">
                      ✓ Resolved on {new Date(selectedEnquiry.resolved_at).toLocaleString()}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {STATUS_OPTIONS.map((opt) => {
                    const isSelected = draftStatus === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setDraftStatus(opt.value)}
                        className={`py-2 px-3 text-xs font-bold rounded-lg border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                          isSelected
                            ? `${opt.color} ring-2 ring-sky-400/50`
                            : "bg-gray-900 border-gray-700 text-gray-400 hover:text-white"
                        }`}
                      >
                        {isSelected && <i className="bi bi-check2"></i>}
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Admin Private Notes */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <i className="bi bi-journal-text"></i> Internal Administrative Notes
                  </label>
                  <span className="text-sm text-gray-400">Visible only to academy staff</span>
                </div>
                <textarea
                  rows={4}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Record follow-up logs, counselor observations, demo batch confirmation details..."
                  className="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-sm text-white placeholder-gray-400 focus:outline-none focus:border-amber-500"
                ></textarea>
              </div>
            </div>

            {actionError && (
              <div className="mx-6 mt-4 p-3 bg-red-950/60 border border-red-700 text-red-200 rounded-lg text-sm font-medium">
                {actionError}
              </div>
            )}

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-gray-850 border-t border-gray-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(selectedEnquiry.id)}
                className="px-3.5 py-2 text-xs font-semibold text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition cursor-pointer"
              >
                <i className="bi bi-trash me-1"></i> Delete Enquiry
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={closeDetailModal}
                  className="px-4 py-2 text-xs font-semibold text-gray-400 hover:text-white bg-gray-800 hover:bg-gray-700 rounded-lg transition cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleSaveDetail}
                  disabled={savingDetail}
                  className="px-5 py-2 text-xs font-bold text-gray-950 bg-sky-400 hover:bg-sky-300 rounded-lg transition disabled:opacity-50 cursor-pointer flex items-center gap-2"
                >
                  {savingDetail && <i className="bi bi-arrow-repeat animate-spin"></i>}
                  Save Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
          <div className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-red-400">
              <div className="w-10 h-10 rounded-xl bg-red-500/20 flex items-center justify-center text-lg">
                <i className="bi bi-exclamation-triangle-fill"></i>
              </div>
              <h3 className="text-base font-bold text-white">Delete Enquiry Record?</h3>
            </div>
            <p className="text-xs text-gray-300">
              Are you sure you want to permanently delete this enquiry? This action cannot be undone and will be recorded in the security audit trail.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 text-xs font-semibold text-gray-400 hover:text-white bg-gray-800 rounded-lg transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteEnquiry}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-500 rounded-lg transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                {deleting && <i className="bi bi-arrow-repeat animate-spin"></i>}
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
