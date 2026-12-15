import React, { useState } from "react";
import AdminCourseMaterialsModal from "./AdminCourseMaterialsModal";
import { useAdminCourses, queryKeys } from "../../hooks/queries";
import { useQueryClient } from "@tanstack/react-query";
import { resolveApiUrl } from "../../services/apiClient";

function getCookie(name) {
  const prefix = `${name}=`;
  const item = document.cookie
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(prefix));
  return item ? decodeURIComponent(item.slice(prefix.length)) : "";
}

async function getCsrfToken() {
  try {
    const res = await fetch(resolveApiUrl("/api/csrf/"), { credentials: "include" });
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.csrfToken) return data.csrfToken;
    }
  } catch {
    // fallback
  }
  return getCookie("csrftoken");
}

const CATEGORY_CHOICES = [
  { value: "spoken", label: "Spoken English" },
  { value: "exam", label: "Exam Preparation" },
  { value: "career", label: "Career Development" },
  { value: "communication", label: "Communication Skills" },
];

export default function AdminCourses() {
  const queryClient = useQueryClient();
  const [actionSuccess, setActionSuccess] = useState("");
  const [actionError, setActionError] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // TanStack Query for admin courses
  const {
    data: courses = [],
    isLoading: loading,
    error: queryError,
    refetch: fetchCourses,
  } = useAdminCourses({
    search,
    category: categoryFilter,
    is_active: statusFilter,
  });
  const error = queryError?.message || "";

  // Create / Edit Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [materialsModalCourse, setMaterialsModalCourse] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    duration: "90 Days",
    fee: "",
    category: "spoken",
    is_active: true,
    is_public: false,
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Deletion / Deactivation Modal State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [courseToDelete, setCourseToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const invalidateCourseQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "courses"] });
    queryClient.invalidateQueries({ queryKey: ["courses"] });
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats });
  };

  const openCreateModal = () => {
    setEditingCourse(null);
    setFormData({
      name: "",
      description: "",
      duration: "90 Days",
      fee: "",
      category: "spoken",
      is_active: true,
      is_public: false,
    });
    setImageFile(null);
    setImagePreview(null);
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (course) => {
    setEditingCourse(course);
    setFormData({
      name: course.name || "",
      description: course.description || "",
      duration: course.duration || "90 Days",
      fee: course.fee !== null && course.fee !== undefined ? String(course.fee) : "",
      category: course.category || "spoken",
      is_active: !!course.is_active,
      is_public: !!course.is_public,
    });
    setImageFile(null);
    setImagePreview(course.image_url || course.image || null);
    setFormError("");
    setModalOpen(true);
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setFormError("Selected image exceeds 5 MB size limit.");
        return;
      }
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
      setFormError("");
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setSubmitting(true);

    try {
      const csrf = await getCsrfToken();
      const body = new FormData();
      body.append("name", formData.name.trim());
      body.append("description", formData.description.trim());
      body.append("duration", formData.duration.trim());
      body.append("category", formData.category);
      body.append("is_active", String(formData.is_active));
      body.append("is_public", String(!!formData.is_public));

      if (formData.fee !== "" && formData.fee !== null) {
        const feeNum = parseFloat(formData.fee);
        if (isNaN(feeNum) || feeNum < 0) {
          throw new Error("Course fee must be a valid non-negative number.");
        }
        body.append("fee", formData.fee);
      }

      if (imageFile) {
        body.append("image", imageFile);
      }

      const url = editingCourse
        ? `/api/admin/courses/${editingCourse.id}/`
        : "/api/admin/courses/";
      const method = editingCourse ? "PATCH" : "POST";

      const res = await fetch(resolveApiUrl(url), {
        method,
        credentials: "include",
        headers: {
          "X-CSRFToken": csrf,
        },
        body,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const firstErr =
          data.detail ||
          (data.name && data.name[0]) ||
          (data.fee && data.fee[0]) ||
          (data.image && data.image[0]) ||
          "Failed to save course. Please check required fields.";
        throw new Error(firstErr);
      }

      setActionSuccess(
        editingCourse
          ? `Course '${data.name}' updated successfully.`
          : `Course '${data.name}' created successfully.`
      );
      setModalOpen(false);
      invalidateCourseQueries();
    } catch (err) {
      setFormError(err.message || "An unexpected error occurred.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (course) => {
    setActionError("");
    setActionSuccess("");
    try {
      const csrf = await getCsrfToken();
      const newStatus = !course.is_active;
      const res = await fetch(resolveApiUrl(`/api/admin/courses/${course.id}/`), {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrf,
        },
        body: JSON.stringify({ is_active: newStatus }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Unable to update course status.");
      }
      setActionSuccess(
        `Course '${course.name}' is now ${newStatus ? "Active" : "Inactive"}.`
      );
      invalidateCourseQueries();
    } catch (err) {
      setActionError(err.message || "Failed to toggle status.");
    }
  };

  const confirmDelete = (course) => {
    setCourseToDelete(course);
    setDeleteModalOpen(true);
  };

  const handleDelete = async () => {
    if (!courseToDelete) return;
    setDeleting(true);
    setActionError("");
    setActionSuccess("");

    try {
      const csrf = await getCsrfToken();
      const res = await fetch(resolveApiUrl(`/api/admin/courses/${courseToDelete.id}/`), {
        method: "DELETE",
        credentials: "include",
        headers: {
          "X-CSRFToken": csrf,
        },
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || "Failed to process course deletion.");
      }

      if (data.action === "deactivated") {
        setActionSuccess(
          `Course '${courseToDelete.name}' has existing enrollments and was safely deactivated.`
        );
      } else {
        setActionSuccess(`Course '${courseToDelete.name}' was permanently deleted.`);
      }

      setDeleteModalOpen(false);
      setCourseToDelete(null);
      invalidateCourseQueries();
    } catch (err) {
      setActionError(err.message || "Failed to delete course.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-700/60 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded text-sm font-semibold uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/20">
              Module 4 – CMS
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Course Management
          </h1>
          <p className="text-xs sm:text-sm text-gray-400 mt-1">
            Create, update, and manage academy curriculum and authorized resource fees.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-xs uppercase tracking-wider rounded-lg transition shadow-lg shadow-amber-500/20 cursor-pointer"
        >
          <i className="bi bi-plus-circle-fill text-sm"></i>
          Add New Course
        </button>
      </div>

      {/* Notifications */}
      {actionSuccess && (
        <div className="p-4 bg-emerald-950/60 border border-emerald-800 text-emerald-200 text-xs sm:text-sm rounded-lg flex items-center justify-between">
          <div className="flex items-center gap-2">
            <i className="bi bi-check-circle-fill text-emerald-400 text-base"></i>
            <span>{actionSuccess}</span>
          </div>
          <button
            onClick={() => setActionSuccess("")}
            className="text-emerald-400 hover:text-white"
          >
            <i className="bi bi-x-lg"></i>
          </button>
        </div>
      )}

      {actionError && (
        <div className="p-4 bg-red-950/60 border border-red-800 text-red-200 text-xs sm:text-sm rounded-lg flex items-center justify-between">
          <div className="flex items-center gap-2">
            <i className="bi bi-exclamation-triangle-fill text-red-400 text-base"></i>
            <span>{actionError}</span>
          </div>
          <button
            onClick={() => setActionError("")}
            className="text-red-400 hover:text-white"
          >
            <i className="bi bi-x-lg"></i>
          </button>
        </div>
      )}

      {/* Search and Filters Bar */}
      <div className="bg-gray-800/80 backdrop-blur border border-gray-700/80 rounded-xl p-4 flex flex-col md:flex-row gap-3">
        <div className="flex-1 relative">
          <i className="bi bi-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by course name or keyword..."
            className="w-full pl-9 pr-4 py-2 bg-gray-900/90 border border-gray-700 rounded-lg text-white text-xs sm:text-sm placeholder-gray-500 focus:ring-2 focus:ring-amber-500 focus:outline-none"
          />
        </div>

        <div className="flex gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 bg-gray-900/90 border border-gray-700 rounded-lg text-white text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
          >
            <option value="">All Categories</option>
            {CATEGORY_CHOICES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-gray-900/90 border border-gray-700 rounded-lg text-white text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>

          {(search || categoryFilter || statusFilter) && (
            <button
              onClick={() => {
                setSearch("");
                setCategoryFilter("");
                setStatusFilter("");
              }}
              className="px-3 py-2 text-xs font-semibold text-gray-400 hover:text-white bg-gray-700/50 hover:bg-gray-700 rounded-lg transition"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Courses Grid / Table */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-gray-400">
          <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-amber-500 mb-3"></div>
          <p className="text-sm">Loading course directory...</p>
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-gray-800/50 border border-gray-700 rounded-xl">
          <i className="bi bi-exclamation-circle text-red-400 text-3xl mb-2 inline-block"></i>
          <p className="text-white font-medium text-sm">{error}</p>
          <button
            onClick={fetchCourses}
            className="mt-3 px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-xs font-semibold text-white rounded-lg transition"
          >
            Retry
          </button>
        </div>
      ) : courses.length === 0 ? (
        <div className="p-12 text-center bg-gray-800/40 border border-gray-700/60 rounded-xl">
          <i className="bi bi-journal-x text-gray-500 text-4xl mb-3 inline-block"></i>
          <h3 className="text-white font-bold text-base">No courses found</h3>
          <p className="text-gray-400 text-xs sm:text-sm mt-1 max-w-sm mx-auto">
            {search || categoryFilter || statusFilter
              ? "No courses match the active filter criteria. Try adjusting your search."
              : "No courses are currently registered in the database. Click 'Add New Course' to create one."}
          </p>
          {!search && !categoryFilter && !statusFilter && (
            <button
              onClick={openCreateModal}
              className="mt-4 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-xs uppercase tracking-wider rounded-lg transition"
            >
              Create First Course
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => (
            <div
              key={course.id}
              className={`bg-gray-800/90 border rounded-xl overflow-hidden flex flex-col transition shadow-md hover:shadow-xl ${
                course.is_active
                  ? "border-gray-700/80 hover:border-gray-600"
                  : "border-gray-800 opacity-75"
              }`}
            >
              {/* Course Thumbnail */}
              <div className="relative h-44 bg-gray-900 overflow-hidden">
                {course.image_url || course.image ? (
                  <img
                    src={course.image_url || course.image}
                    alt={course.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-gray-600">
                    <i className="bi bi-image text-3xl mb-1"></i>
                    <span className="text-xs">No image provided</span>
                  </div>
                )}
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded text-sm font-bold uppercase tracking-wider bg-black/70 backdrop-blur-md text-amber-400 border border-amber-500/30">
                    {course.category_label || course.category}
                  </span>
                </div>
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-sm font-bold uppercase tracking-wider ${
                      course.is_public
                        ? "bg-blue-500/90 text-white"
                        : "bg-slate-700/90 text-slate-200"
                    }`}
                  >
                    {course.is_public ? "Public" : "Internal"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-sm font-bold uppercase tracking-wider ${
                      course.is_active
                        ? "bg-emerald-500/90 text-white"
                        : "bg-gray-600/90 text-gray-200"
                    }`}
                  >
                    {course.is_active ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>

              {/* Course Info */}
              <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <h3 className="text-base font-bold text-white leading-snug">
                    {course.name}
                  </h3>
                  <p className="text-xs text-gray-400 mt-1.5 line-clamp-2">
                    {course.description}
                  </p>
                </div>

                <div className="space-y-2 border-t border-gray-700/60 pt-3 text-xs">
                  <div className="flex items-center justify-between text-gray-300">
                    <span className="text-gray-400 flex items-center gap-1.5">
                      <i className="bi bi-clock-history text-amber-400"></i> Duration:
                    </span>
                    <span className="font-semibold text-white">{course.duration}</span>
                  </div>

                  <div className="flex items-center justify-between text-gray-300">
                    <span className="text-gray-400 flex items-center gap-1.5">
                      <i className="bi bi-shield-lock-fill text-amber-400"></i> Admin Fee:
                    </span>
                    <span className="font-mono font-bold text-amber-400">
                      {course.fee !== null && course.fee !== undefined
                        ? `₹${parseFloat(course.fee).toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}`
                        : "Not specified"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-gray-300">
                    <span className="text-gray-400 flex items-center gap-1.5">
                      <i className="bi bi-people text-blue-400"></i> Enrolled:
                    </span>
                    <span className="font-semibold text-white">
                      {course.enrolled_count || 0} student
                      {course.enrolled_count === 1 ? "" : "s"}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-2 flex items-center gap-2 border-t border-gray-700/60 flex-wrap sm:flex-nowrap">
                  <button
                    onClick={() => openEditModal(course)}
                    className="flex-1 py-1.5 px-2.5 bg-gray-700/70 hover:bg-gray-700 text-gray-200 hover:text-white rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <i className="bi bi-pencil-square text-amber-400"></i>
                    Edit
                  </button>

                  <button
                    onClick={() => setMaterialsModalCourse(course)}
                    className="py-1.5 px-2.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    title="Manage syllabus, notes, videos and resources"
                  >
                    <i className="bi bi-folder2-open text-amber-400"></i>
                    Materials
                  </button>

                  <button
                    onClick={() => handleToggleStatus(course)}
                    className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      course.is_active
                        ? "bg-gray-700 text-gray-400 hover:text-amber-400"
                        : "bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"
                    }`}
                    title={course.is_active ? "Deactivate course" : "Activate course"}
                  >
                    {course.is_active ? "Deactivate" : "Activate"}
                  </button>

                  <button
                    onClick={() => confirmDelete(course)}
                    className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition cursor-pointer"
                    title="Delete or safely deactivate course"
                  >
                    <i className="bi bi-trash3 text-sm"></i>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto">
          <div className="bg-gray-800 border border-gray-700 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-gray-700 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white">
                  {editingCourse ? "Edit Course" : "Create New Course"}
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Configure curriculum details and authorized administrator fees
                </p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="text-gray-400 hover:text-white p-1"
              >
                <i className="bi bi-x-lg text-base"></i>
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-red-950/60 border border-red-800 text-red-200 text-xs rounded-lg flex items-center gap-2">
                <i className="bi bi-exclamation-triangle-fill text-red-400"></i>
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">
                  Course Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Spoken English Masterclass"
                  className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-white text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">
                    Category *
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-white text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  >
                    {CATEGORY_CHOICES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">
                    Duration *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.duration}
                    onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                    placeholder="e.g. 90 Days or 3 Months"
                    className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-white text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">
                  Course Fee (₹) <span className="text-amber-400 text-sm lowercase">(authorized admin only)</span>
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 text-sm">
                    ₹
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.fee}
                    onChange={(e) => setFormData({ ...formData, fee: e.target.value })}
                    placeholder="e.g. 4500.00"
                    className="w-full pl-8 pr-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-white text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none font-mono"
                  />
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Fee remains private and strictly hidden from students and public website.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">
                  Description *
                </label>
                <textarea
                  required
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Comprehensive curriculum outline, target audience, and outcomes..."
                  className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-white text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                ></textarea>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">
                  Course Image (Upload)
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageChange}
                  className="w-full text-xs text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-gray-700 file:text-gray-200 hover:file:bg-gray-600 cursor-pointer"
                />
                {imagePreview && (
                  <div className="mt-2.5 relative w-32 h-20 rounded-lg overflow-hidden border border-gray-700">
                    <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="course_is_active"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="w-4 h-4 rounded bg-gray-900 border-gray-700 text-amber-500 focus:ring-amber-500 cursor-pointer"
                />
                <label htmlFor="course_is_active" className="text-xs text-gray-300 cursor-pointer select-none">
                  Course is active for student learning and enrollments
                </label>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="course_is_public"
                  checked={!!formData.is_public}
                  onChange={(e) => setFormData({ ...formData, is_public: e.target.checked })}
                  className="w-4 h-4 rounded bg-gray-900 border-gray-700 text-blue-500 focus:ring-blue-500 cursor-pointer"
                />
                <label htmlFor="course_is_public" className="text-xs text-gray-300 cursor-pointer select-none">
                  Show on Public Website Catalog (leave unchecked for internal learning courses)
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-gray-700 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-xs font-semibold transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-xs uppercase tracking-wider rounded-lg transition flex items-center gap-1.5 disabled:opacity-50"
                >
                  {submitting && <div className="animate-spin h-3.5 w-3.5 border-2 border-gray-950 border-t-transparent rounded-full"></div>}
                  {editingCourse ? "Update Course" : "Create Course"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE / DEACTIVATE CONFIRMATION MODAL */}
      {deleteModalOpen && courseToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="bg-gray-800 border border-gray-700 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-amber-400">
              <i className="bi bi-exclamation-triangle-fill text-2xl"></i>
              <h3 className="text-base font-bold text-white">Confirm Removal</h3>
            </div>
            <p className="text-xs text-gray-300 leading-relaxed">
              Are you sure you want to remove <strong className="text-white">"{courseToDelete.name}"</strong>?
            </p>
            <div className="p-3 bg-gray-900/80 border border-gray-700/80 rounded-lg text-xs text-gray-400 space-y-1.5">
              <p className="flex items-center gap-1.5 text-gray-300 font-semibold">
                <i className="bi bi-shield-check text-emerald-400"></i> Safe Enrollment Retention
              </p>
              <p>
                If any student has ever enrolled in this course, it will be <strong>soft-deactivated</strong> automatically. Student enrollment history and records will never be damaged or deleted.
              </p>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-xs font-semibold transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-bold text-xs uppercase tracking-wider rounded-lg transition disabled:opacity-50 flex items-center gap-1.5"
              >
                {deleting && <div className="animate-spin h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full"></div>}
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MATERIALS MODAL */}
      {materialsModalCourse && (
        <AdminCourseMaterialsModal
          course={materialsModalCourse}
          onClose={() => setMaterialsModalCourse(null)}
        />
      )}
    </div>
  );
}
