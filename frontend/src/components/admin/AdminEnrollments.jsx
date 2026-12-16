import React, { useState, useCallback, useEffect } from "react";
import { useAdminEnrollments, useAdminCourses, useAdminStudents, queryKeys } from "../../hooks/queries";
import { resolveApiUrl } from "../../services/apiClient";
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
  await fetch(resolveApiUrl("/api/csrf/"), { credentials: "include" });
  return getCookie("csrftoken");
}

export default function AdminEnrollments() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [courseFilter, setCourseFilter] = useState("");

  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [remarksDraft, setRemarksDraft] = useState("");

  const [confirmAction, setConfirmAction] = useState(null); // { id, status, label }
  const [updating, setUpdating] = useState(false);

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignStudentId, setAssignStudentId] = useState("");
  const [assignStudentSearch, setAssignStudentSearch] = useState("");
  const [debouncedStudentSearch, setDebouncedStudentSearch] = useState("");
  const [assignStudentDropdownOpen, setAssignStudentDropdownOpen] = useState(false);
  const [selectedAssignStudentObj, setSelectedAssignStudentObj] = useState(null);
  const [assignCourseId, setAssignCourseId] = useState("");
  const [assignRemarks, setAssignRemarks] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState("");

  // Type-to-search: wait 300ms after the admin stops typing, then search the API.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedStudentSearch(assignStudentSearch.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [assignStudentSearch]);

  // TanStack Query for courses & searchable active-students options
  const { data: courses = [] } = useAdminCourses();
  const { data: studentsData, isFetching: studentsFetching } = useAdminStudents({
    is_active: "true",
    page: 1,
    page_size: 20,
    search: debouncedStudentSearch || undefined,
  });
  const activeStudents = studentsData?.results || [];
  const activeCourses = courses.filter((c) => c.is_active !== false);
  const selectedAssignStudent =
    selectedAssignStudentObj || activeStudents.find((s) => String(s.id) === String(assignStudentId));
  const selectedAssignCourse = activeCourses.find((c) => String(c.id) === String(assignCourseId));

  // TanStack Query for paginated enrollments
  const {
    data: enrollmentData,
    isLoading: loading,
    error: queryError,
    refetch: fetchEnrollments,
  } = useAdminEnrollments({
    page,
    search,
    status: statusFilter,
    course: courseFilter,
  });

  const enrollments = enrollmentData?.results || [];
  const count = enrollmentData?.count || 0;
  const next = enrollmentData?.next;
  const previous = enrollmentData?.previous;
  const error = queryError?.message || "";

  const fetchDetail = useCallback(async (id) => {
    setDetailLoading(true);
    setDetailError("");
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/enrollments/${id}/`), { credentials: "include" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Unable to load enrollment details.");
      }
      const data = await res.json();
      setDetail(data);
      setRemarksDraft(data.admin_remarks || "");
    } catch (err) {
      setDetailError(err.message || "Failed to fetch enrollment details.");
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const openDetail = (enr) => {
    setSelected(enr);
    setActionError("");
    setActionSuccess("");
    fetchDetail(enr.id);
  };

  const closeDetail = () => {
    setSelected(null);
    setDetail(null);
    setDetailError("");
    setRemarksDraft("");
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput);
  };

  const handleStatusFilterChange = (e) => {
    setStatusFilter(e.target.value);
    setPage(1);
  };

  const handleCourseFilterChange = (e) => {
    setCourseFilter(e.target.value);
    setPage(1);
  };

  const handleClear = () => {
    setSearchInput("");
    setSearch("");
    setStatusFilter("");
    setCourseFilter("");
    setPage(1);
  };

  const openAssignModal = () => {
    setAssignError("");
    setActionError("");
    setActionSuccess("");
    setAssignStudentId("");
    setAssignStudentSearch("");
    setDebouncedStudentSearch("");
    setAssignStudentDropdownOpen(false);
    setSelectedAssignStudentObj(null);
    setAssignCourseId("");
    setAssignRemarks("");
    setAssignOpen(true);
  };

  const closeAssignModal = () => {
    if (assigning) return;
    setAssignOpen(false);
    setAssignStudentDropdownOpen(false);
    setAssignError("");
  };

  const handleAssignStudentSearchChange = (e) => {
    // Typing a new search invalidates any previously picked student.
    setAssignStudentSearch(e.target.value);
    setAssignStudentId("");
    setSelectedAssignStudentObj(null);
    setAssignStudentDropdownOpen(true);
  };

  const selectAssignStudent = (student) => {
    setAssignStudentId(String(student.id));
    setSelectedAssignStudentObj(student);
    setAssignStudentSearch(`${student.full_name} (${student.email})`);
    setAssignStudentDropdownOpen(false);
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignStudentId) {
      setAssignError("Please select an existing student.");
      return;
    }
    if (!assignCourseId) {
      setAssignError("Please select an active course.");
      return;
    }
    if (assignRemarks.length > 1000) {
      setAssignError("Admin remarks cannot exceed 1,000 characters.");
      return;
    }

    setAssigning(true);
    setAssignError("");
    setActionError("");
    setActionSuccess("");
    try {
      const csrf = await getCsrfToken();
      const res = await fetch(resolveApiUrl("/api/admin/enrollments/"), {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrf,
        },
        body: JSON.stringify({
          student: Number(assignStudentId),
          course: Number(assignCourseId),
          admin_remarks: assignRemarks.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          data.detail ||
          (data.student && data.student[0]) ||
          (data.course && data.course[0]) ||
          "Failed to assign course.";
        throw new Error(msg);
      }

      setAssignOpen(false);
      setActionSuccess(
        `Assigned "${selectedAssignCourse?.name || "course"}" to ${selectedAssignStudent?.full_name || "student"} with pending status.`
      );
      await fetchEnrollments();
      queryClient.invalidateQueries({ queryKey: ["admin", "enrollments"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats });
    } catch (err) {
      setAssignError(err.message || "Unable to assign course.");
    } finally {
      setAssigning(false);
    }
  };

  const submitUpdate = async (id, payload, successMsg) => {
    if (payload.admin_remarks && payload.admin_remarks.length > 1000) {
      setActionError("Admin remarks cannot exceed 1,000 characters.");
      return;
    }
    setUpdating(true);
    setActionError("");
    setActionSuccess("");
    try {
      const csrf = await getCsrfToken();
      const res = await fetch(resolveApiUrl(`/api/admin/enrollments/${id}/`), {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrf,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          data.detail ||
          (data.status && data.status[0]) ||
          (data.admin_remarks && data.admin_remarks[0]) ||
          "Failed to update enrollment.";
        throw new Error(msg);
      }
      setActionSuccess(successMsg);
      await fetchEnrollments();
      await fetchDetail(id);
      queryClient.invalidateQueries({ queryKey: ["admin", "enrollments"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats });
    } catch (err) {
      setActionError(err.message || "Unable to update enrollment.");
    } finally {
      setUpdating(false);
      setConfirmAction(null);
    }
  };

  const requestStatusChange = (status) => {
    if (!selected) return;
    if (remarksDraft.length > 1000) {
      setActionError("Admin remarks cannot exceed 1,000 characters.");
      return;
    }
    setConfirmAction({
      id: selected.id,
      status,
      label: status === "approved" ? "Approve" : "Reject",
    });
  };

  const saveRemarks = () => {
    if (!selected) return;
    if (remarksDraft.length > 1000) {
      setActionError("Admin remarks cannot exceed 1,000 characters.");
      return;
    }
    submitUpdate(selected.id, { admin_remarks: remarksDraft }, "Admin remarks updated successfully.");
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-gray-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Enrollment Management
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Review, filter by course/status, and approve or reject student course enrollment requests.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-sm text-gray-400">
            Total: <span className="text-white font-semibold">{count}</span>
          </div>
          <button
            type="button"
            onClick={openAssignModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg shadow-sm transition cursor-pointer"
          >
            <i className="bi bi-plus-circle"></i> Assign Course
          </button>
        </div>
      </div>

      <form onSubmit={handleSearchSubmit} className="flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <i className="bi bi-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"></i>
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by student name, email, or course"
            className="w-full pl-10 pr-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-400 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={handleStatusFilterChange}
            className="px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:ring-2 focus:ring-amber-500 focus:outline-none cursor-pointer"
            aria-label="Filter by status"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>

          {/* Course Filter */}
          <select
            value={courseFilter}
            onChange={handleCourseFilterChange}
            className="px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white focus:ring-2 focus:ring-amber-500 focus:outline-none cursor-pointer max-w-[200px]"
            aria-label="Filter by course"
          >
            <option value="">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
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

      {actionError && !selected && (
        <div className="p-3 bg-red-950/40 border border-red-800 text-red-200 rounded-lg text-sm flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError("")} className="text-red-400 hover:text-red-200 cursor-pointer">
            <i className="bi bi-x-lg"></i>
          </button>
        </div>
      )}
      {actionSuccess && !selected && (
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
          <p className="text-gray-400 text-sm">Loading enrollments...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-950/40 border border-red-800 rounded-xl text-center">
          <i className="bi bi-exclamation-triangle text-3xl text-red-400 mb-2 block"></i>
          <p className="text-red-200 font-semibold mb-3">{error}</p>
          <button
            onClick={fetchEnrollments}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : enrollments.length === 0 ? (
        <div className="py-16 text-center bg-gray-800/50 border border-gray-700 rounded-xl">
          <i className="bi bi-inbox text-4xl text-gray-400 mb-3 block"></i>
          <p className="text-gray-300 font-semibold">No enrollment requests found.</p>
          <p className="text-gray-400 text-sm mt-1">
            {search || statusFilter || courseFilter ? "Try adjusting your filters or search." : "Enrollment requests will appear here."}
          </p>
        </div>
      ) : (
        <>
          <div className="hidden lg:block overflow-x-auto bg-gray-800 border border-gray-700 rounded-xl">
            <table className="min-w-full divide-y divide-gray-700 text-sm">
              <thead className="bg-gray-800/80">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-gray-300">Student</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-300">Course</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-300">Requested</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-300">Status</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-300">Remarks</th>
                  <th className="px-4 py-3 text-right font-semibold text-gray-300">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700/80">
                {enrollments.map((enr) => (
                  <tr key={enr.id} className="hover:bg-gray-700/30">
                    <td className="px-4 py-3">
                      <p className="text-white font-medium">{enr.student_name}</p>
                      <p className="text-xs text-gray-400">{enr.student_email}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-200">{enr.course_name}</td>
                    <td className="px-4 py-3 text-gray-400 text-xs">{formatDate(enr.enrolled_at)}</td>
                    <td className="px-4 py-3"><span className={statusBadge(enr.status)}>{enr.status}</span></td>
                    <td className="px-4 py-3 text-gray-300 text-xs max-w-[200px] truncate">
                      {enr.admin_remarks || <span className="text-gray-400">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openDetail(enr)}
                          className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          disabled={enr.status === "approved"}
                          onClick={() => { openDetail(enr); setConfirmAction({ id: enr.id, status: "approved", label: "Approve" }); }}
                          className="px-3 py-1.5 bg-green-600/80 hover:bg-green-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg text-xs font-semibold transition cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={enr.status === "rejected"}
                          onClick={() => { openDetail(enr); setConfirmAction({ id: enr.id, status: "rejected", label: "Reject" }); }}
                          className="px-3 py-1.5 bg-red-600/80 hover:bg-red-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg text-xs font-semibold transition cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:hidden space-y-4">
            {enrollments.map((enr) => (
              <div key={enr.id} className="bg-gray-800 border border-gray-700 rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-white font-semibold">{enr.student_name}</p>
                    <p className="text-xs text-gray-400">{enr.student_email}</p>
                  </div>
                  <span className={statusBadge(enr.status)}>{enr.status}</span>
                </div>
                <div className="text-sm text-gray-300 space-y-1">
                  <p><span className="text-gray-400">Course:</span> {enr.course_name}</p>
                  <p><span className="text-gray-400">Requested:</span> {formatDate(enr.enrolled_at)}</p>
                  <p className="text-xs"><span className="text-gray-400">Remarks:</span> {enr.admin_remarks || "—"}</p>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button type="button" onClick={() => openDetail(enr)} className="px-3 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-xs font-semibold cursor-pointer">View</button>
                  <button type="button" disabled={enr.status === "approved"} onClick={() => { openDetail(enr); setConfirmAction({ id: enr.id, status: "approved", label: "Approve" }); }} className="px-3 py-2 bg-green-600/80 hover:bg-green-600 disabled:opacity-40 text-white rounded-lg text-xs font-semibold cursor-pointer">Approve</button>
                  <button type="button" disabled={enr.status === "rejected"} onClick={() => { openDetail(enr); setConfirmAction({ id: enr.id, status: "rejected", label: "Reject" }); }} className="px-3 py-2 bg-red-600/80 hover:bg-red-600 disabled:opacity-40 text-white rounded-lg text-xs font-semibold cursor-pointer">Reject</button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            <p className="text-xs text-gray-400">Page {page} • {enrollments.length} shown</p>
            <div className="flex gap-2">
              <button type="button" disabled={!previous || loading} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed text-gray-200 border border-gray-700 rounded-lg text-sm font-semibold transition cursor-pointer">← Previous</button>
              <button type="button" disabled={!next || loading} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed text-gray-200 border border-gray-700 rounded-lg text-sm font-semibold transition cursor-pointer">Next →</button>
            </div>
          </div>
        </>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="bg-gray-800 border border-gray-700 rounded-2xl shadow-2xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="text-lg font-bold text-white">Enrollment Details</h3>
                <p className="text-xs text-gray-400">Request #{selected.id}</p>
              </div>
              <button type="button" onClick={closeDetail} className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg cursor-pointer" aria-label="Close">
                <i className="bi bi-x-lg"></i>
              </button>
            </div>

            {actionError && (
              <div className="mb-3 p-3 bg-red-950/40 border border-red-800 text-red-200 rounded-lg text-sm flex items-center justify-between gap-2">
                <span>{actionError}</span>
                <button type="button" onClick={() => setActionError("")} className="text-red-400 hover:text-red-200 cursor-pointer">
                  <i className="bi bi-x-lg"></i>
                </button>
              </div>
            )}
            {actionSuccess && (
              <div className="mb-3 p-3 bg-green-950/40 border border-green-800 text-green-200 rounded-lg text-sm flex items-center justify-between gap-2">
                <span>{actionSuccess}</span>
                <button type="button" onClick={() => setActionSuccess("")} className="text-green-400 hover:text-green-200 cursor-pointer">
                  <i className="bi bi-x-lg"></i>
                </button>
              </div>
            )}

            {detailLoading ? (
              <div className="py-10 flex flex-col items-center justify-center">
                <svg className="animate-spin h-8 w-8 text-amber-500 mb-3" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" strokeWidth="4" stroke="currentColor" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                <p className="text-gray-400 text-sm">Loading details...</p>
              </div>
            ) : detailError ? (
              <div className="p-4 bg-red-950/40 border border-red-800 rounded-lg text-center">
                <p className="text-red-200 text-sm mb-3">{detailError}</p>
                <button type="button" onClick={() => fetchDetail(selected.id)} className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold cursor-pointer">Retry</button>
              </div>
            ) : detail ? (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-gray-900/40 border border-gray-700 rounded-lg p-4">
                    <h4 className="text-sm font-bold text-white mb-2 flex items-center gap-2"><i className="bi bi-person text-amber-400"></i> Student</h4>
                    <div className="text-sm text-gray-300 space-y-1">
                      <p><span className="text-gray-400">Name:</span> {detail.student?.full_name || detail.student_name || "—"}</p>
                      <p><span className="text-gray-400">Email:</span> {detail.student?.email || detail.student_email || "—"}</p>
                      <p><span className="text-gray-400">Phone:</span> {detail.student?.phone || "—"}</p>
                      <p><span className="text-gray-400">Registered:</span> {formatDate(detail.student?.registration_date)}</p>
                    </div>
                  </div>
                  <div className="bg-gray-900/40 border border-gray-700 rounded-lg p-4">
                    <h4 className="text-sm font-bold text-white mb-2 flex items-center gap-2"><i className="bi bi-journal-bookmark text-purple-400"></i> Course</h4>
                    <div className="text-sm text-gray-300 space-y-1">
                      <p><span className="text-gray-400">Name:</span> {detail.course?.name || detail.course_name || "—"}</p>
                      <p><span className="text-gray-400">Category:</span> {detail.course?.category_label || "—"}</p>
                      <p><span className="text-gray-400">Duration:</span> {detail.course?.duration || "—"}</p>
                      <p><span className="text-gray-400">Active:</span> {detail.course?.is_active ? "Yes" : "No"}</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <span className="text-gray-400">Submitted: <span className="text-gray-200">{formatDate(detail.enrolled_at)}</span></span>
                  <span className="text-gray-400">Status: <span className={statusBadge(detail.status)}>{detail.status}</span></span>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-sm font-semibold text-gray-300">Admin Remarks</label>
                    <span
                      className={`text-xs ${
                        remarksDraft.length > 1000 ? "text-red-400 font-bold" : "text-gray-400"
                      }`}
                    >
                      {remarksDraft.length} / 1,000 characters
                    </span>
                  </div>
                  <textarea
                    value={remarksDraft}
                    onChange={(e) => setRemarksDraft(e.target.value)}
                    rows={3}
                    placeholder="Add remarks for this enrollment (internal administrative notes)..."
                    className={`w-full px-3 py-2 bg-gray-900 border rounded-lg text-sm text-white placeholder-gray-400 focus:outline-none ${
                      remarksDraft.length > 1000
                        ? "border-red-500 focus:ring-2 focus:ring-red-500"
                        : "border-gray-700 focus:ring-2 focus:ring-amber-500"
                    }`}
                  />
                  {remarksDraft.length > 1000 && (
                    <p className="text-xs text-red-400 mt-1">
                      Remarks exceed the 1,000 character maximum by {remarksDraft.length - 1000} character(s).
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={updating || remarksDraft.length > 1000}
                      onClick={saveRemarks}
                      className="px-4 py-2 bg-gray-700 hover:bg-gray-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg text-sm font-semibold transition cursor-pointer"
                    >
                      {updating ? "Saving..." : "Save Remarks"}
                    </button>
                    <button
                      type="button"
                      disabled={updating || detail.status === "approved" || remarksDraft.length > 1000}
                      onClick={() => requestStatusChange("approved")}
                      className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg text-sm font-semibold transition cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={updating || detail.status === "rejected" || remarksDraft.length > 1000}
                      onClick={() => requestStatusChange("rejected")}
                      className="px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg text-sm font-semibold transition cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {confirmAction && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="bg-gray-800 border border-gray-700 rounded-2xl shadow-2xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-white mb-2">Confirm {confirmAction.label}</h3>
            <p className="text-sm text-gray-300 mb-2">
              Are you sure you want to <span className="font-semibold text-white">{confirmAction.label.toLowerCase()}</span> this enrollment request (#{confirmAction.id})?
            </p>
            {remarksDraft && (
              <p className="text-xs text-gray-400 mb-4 bg-gray-900/60 p-2.5 rounded border border-gray-700 line-clamp-3">
                <span className="text-gray-400 font-semibold block mb-0.5">Remarks to save:</span>
                {remarksDraft}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmAction(null)} disabled={updating} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-lg text-sm font-semibold transition cursor-pointer">Cancel</button>
              <button
                type="button"
                disabled={updating || remarksDraft.length > 1000}
                onClick={() => submitUpdate(confirmAction.id, { status: confirmAction.status, admin_remarks: remarksDraft }, `Enrollment ${confirmAction.status} successfully.`)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold text-white transition disabled:opacity-60 cursor-pointer ${confirmAction.status === "approved" ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}`}
              >
                {updating ? "Updating..." : `Yes, ${confirmAction.label}`}
              </button>
            </div>
          </div>
        </div>
      )}
      {assignOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="assign-course-modal-title"
          onClick={closeAssignModal}
        >
          <div
            className="bg-white border border-blue-100 rounded-2xl shadow-2xl max-w-lg w-full p-6 text-gray-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-gray-200">
              <div>
                <h2 id="assign-course-modal-title" className="text-xl font-bold text-gray-900">
                  Assign Course to Student
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  New assignments are created with pending status and require approval before student access.
                </p>
              </div>
              <button
                type="button"
                onClick={closeAssignModal}
                disabled={assigning}
                aria-label="Close assign course dialog"
                className="text-gray-400 hover:text-gray-700 p-1 cursor-pointer"
              >
                <i className="bi bi-x-lg"></i>
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="mt-4 space-y-4">
              {assignError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-medium">
                  {assignError}
                </div>
              )}

              <div>
                <label htmlFor="assign-student-search" className="block text-xs font-semibold text-gray-700 mb-1">
                  Select Student
                </label>
                <div className="relative">
                  <input
                    id="assign-student-search"
                    type="text"
                    role="combobox"
                    aria-expanded={assignStudentDropdownOpen}
                    aria-controls="assign-student-options"
                    autoComplete="off"
                    value={assignStudentSearch}
                    onChange={handleAssignStudentSearchChange}
                    onFocus={() => setAssignStudentDropdownOpen(true)}
                    onBlur={() => setAssignStudentDropdownOpen(false)}
                    placeholder="Type a student name, email, or phone to search…"
                    className="w-full px-3 py-2.5 bg-white border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 focus:outline-none"
                  />
                  {assignStudentDropdownOpen && (
                    <ul
                      id="assign-student-options"
                      role="listbox"
                      className="absolute z-10 mt-1 w-full max-h-56 overflow-y-auto bg-white border border-gray-300 rounded-lg shadow-lg py-1"
                    >
                      {studentsFetching ? (
                        <li className="px-3 py-2.5 text-sm text-gray-500">Searching students…</li>
                      ) : activeStudents.length === 0 ? (
                        <li className="px-3 py-2.5 text-sm text-gray-500">
                          No active students match “{assignStudentSearch.trim()}”.
                        </li>
                      ) : (
                        activeStudents.map((s) => (
                          <li key={s.id}>
                            <button
                              type="button"
                              role="option"
                              aria-selected={String(s.id) === String(assignStudentId)}
                              onClick={(e) => {
                                e.preventDefault();
                                selectAssignStudent(s);
                              }}
                              // onMouseDown fires before the input's onBlur closes the list.
                              onMouseDown={(e) => {
                                e.preventDefault();
                                selectAssignStudent(s);
                              }}
                              className="w-full text-left px-3 py-2.5 text-sm text-gray-900 hover:bg-blue-50 cursor-pointer"
                            >
                              <span className="font-medium">{s.full_name}</span>{" "}
                              <span className="text-gray-500">
                                ({s.email}
                                {s.phone ? ` • ${s.phone}` : ""})
                              </span>
                            </button>
                          </li>
                        ))
                      )}
                    </ul>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Search loads active students from the server as you type — no 100-student limit.
                </p>
              </div>

              <div>
                <label htmlFor="assign-course-select" className="block text-xs font-semibold text-gray-700 mb-1">
                  Select Active Course
                </label>
                <select
                  id="assign-course-select"
                  value={assignCourseId}
                  onChange={(e) => setAssignCourseId(e.target.value)}
                  required
                  className="w-full px-3 py-2.5 bg-white border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">-- Choose an active course --</option>
                  {activeCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {(selectedAssignStudent || selectedAssignCourse) && (
                <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-xs space-y-1.5">
                  <p className="font-bold text-blue-900 uppercase tracking-wider text-sm">
                    Assignment Summary
                  </p>
                  <p className="text-gray-700">
                    <span className="font-semibold text-gray-900">Student:</span>{" "}
                    {selectedAssignStudent
                      ? `${selectedAssignStudent.full_name} (${selectedAssignStudent.email})`
                      : "Not selected"}
                  </p>
                  <p className="text-gray-700">
                    <span className="font-semibold text-gray-900">Course:</span>{" "}
                    {selectedAssignCourse ? selectedAssignCourse.name : "Not selected"}
                  </p>
                  <p className="text-gray-700">
                    <span className="font-semibold text-gray-900">Initial Status:</span>{" "}
                    <span className="inline-block px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">
                      Pending Approval
                    </span>
                  </p>
                </div>
              )}

              <div>
                <label htmlFor="assign-remarks-input" className="block text-xs font-semibold text-gray-700 mb-1">
                  Admin Remarks (Optional)
                </label>
                <textarea
                  id="assign-remarks-input"
                  rows={2}
                  maxLength={1000}
                  value={assignRemarks}
                  onChange={(e) => setAssignRemarks(e.target.value)}
                  placeholder="Optional notes for this course assignment..."
                  className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={closeAssignModal}
                  disabled={assigning}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-semibold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assigning || !assignStudentId || !assignCourseId}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm font-semibold transition cursor-pointer"
                >
                  {assigning ? "Assigning..." : "Assign Course"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
