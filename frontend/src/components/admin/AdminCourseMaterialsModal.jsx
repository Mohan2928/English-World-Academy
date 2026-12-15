import React, { useCallback, useEffect, useState } from "react";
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

export default function AdminCourseMaterialsModal({ course, onClose }) {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [actionError, setActionError] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");

  // Upload / Add form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    material_type: "document",
    youtube_url: "",
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Delete state
  const [deletingId, setDeletingId] = useState(null);

  // Edit / Replace state
  const [editingMaterial, setEditingMaterial] = useState(null);
  const [editFormData, setEditFormData] = useState({
    title: "",
    description: "",
    material_type: "document",
    youtube_url: "",
  });
  const [replaceFile, setReplaceFile] = useState(null);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState("");

  // Active Video Preview
  const [previewVideo, setPreviewVideo] = useState(null);

  const fetchMaterials = useCallback(async () => {
    if (!course) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/courses/${course.id}/materials/`), {
        credentials: "include",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Unable to fetch materials.");
      }
      const data = await res.json();
      setMaterials(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Failed to load materials.");
      setMaterials([]);
    } finally {
      setLoading(false);
    }
  }, [course]);

  useEffect(() => {
    fetchMaterials();
  }, [fetchMaterials]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const type = formData.material_type;
      if (type === "document" && file.size > 25 * 1024 * 1024) {
        setFormError("PDF document size must not exceed 25 MB.");
        return;
      }
      if (type === "archive" && file.size > 50 * 1024 * 1024) {
        setFormError("ZIP archive size must not exceed 50 MB.");
        return;
      }
      if (type === "video" && file.size > 100 * 1024 * 1024) {
        setFormError("Video file size must not exceed 100 MB.");
        return;
      }
      setSelectedFile(file);
      setFormError("");
    }
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setSubmitting(true);

    try {
      const csrf = await getCsrfToken();
      const body = new FormData();
      body.append("course", String(course.id));
      body.append("title", formData.title.trim());
      body.append("description", formData.description.trim());
      body.append("material_type", formData.material_type);

      if (formData.material_type === "youtube") {
        if (!formData.youtube_url.trim()) {
          throw new Error("Please enter a valid YouTube video URL.");
        }
        body.append("youtube_url", formData.youtube_url.trim());
      } else {
        if (!selectedFile) {
          throw new Error(`Please select a file to upload for this ${formData.material_type} material.`);
        }
        body.append("file", selectedFile);
      }

      const res = await fetch(resolveApiUrl(`/api/admin/courses/${course.id}/materials/`), {
        method: "POST",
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
          (data.title && data.title[0]) ||
          (data.file && data.file[0]) ||
          (data.youtube_url && data.youtube_url[0]) ||
          "Failed to upload material.";
        throw new Error(firstErr);
      }

      setActionSuccess(`Material '${data.title}' added successfully.`);
      setShowAddForm(false);
      setFormData({
        title: "",
        description: "",
        material_type: "document",
        youtube_url: "",
      });
      setSelectedFile(null);
      fetchMaterials();
    } catch (err) {
      setFormError(err.message || "An unexpected error occurred.");
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (mat) => {
    setEditingMaterial(mat);
    setEditFormData({
      title: mat.title || "",
      description: mat.description || "",
      material_type: mat.material_type || "document",
      youtube_url: mat.youtube_url || "",
    });
    setReplaceFile(null);
    setEditError("");
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editingMaterial) return;
    setEditError("");
    setEditSubmitting(true);

    try {
      const csrf = await getCsrfToken();
      const body = new FormData();
      body.append("title", editFormData.title.trim());
      body.append("description", editFormData.description.trim());

      if (editingMaterial.material_type === "youtube") {
        if (!editFormData.youtube_url.trim()) {
          throw new Error("Please enter a valid YouTube video URL.");
        }
        body.append("youtube_url", editFormData.youtube_url.trim());
      } else {
        if (replaceFile) {
          const type = editingMaterial.material_type;
          if (type === "document" && replaceFile.size > 25 * 1024 * 1024) {
            throw new Error("PDF document size must not exceed 25 MB.");
          }
          if (type === "archive" && replaceFile.size > 50 * 1024 * 1024) {
            throw new Error("ZIP archive size must not exceed 50 MB.");
          }
          if (type === "video" && replaceFile.size > 100 * 1024 * 1024) {
            throw new Error("Video file size must not exceed 100 MB.");
          }
          body.append("file", replaceFile);
        }
      }

      const res = await fetch(resolveApiUrl(`/api/admin/materials/${editingMaterial.id}/`), {
        method: "PATCH",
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
          (data.title && data.title[0]) ||
          (data.file && data.file[0]) ||
          (data.youtube_url && data.youtube_url[0]) ||
          "Failed to update material.";
        throw new Error(firstErr);
      }

      setActionSuccess(`Material '${data.title}' updated successfully.`);
      setEditingMaterial(null);
      setReplaceFile(null);
      fetchMaterials();
    } catch (err) {
      setEditError(err.message || "Failed to update material.");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDelete = async (mat) => {
    if (!window.confirm(`Are you sure you want to delete material '${mat.title}'?`)) return;
    setDeletingId(mat.id);
    setActionError("");
    setActionSuccess("");

    try {
      const csrf = await getCsrfToken();
      const res = await fetch(resolveApiUrl(`/api/admin/materials/${mat.id}/`), {
        method: "DELETE",
        credentials: "include",
        headers: {
          "X-CSRFToken": csrf,
        },
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Unable to delete material.");
      }

      setActionSuccess(`Material '${mat.title}' deleted successfully.`);
      fetchMaterials();
    } catch (err) {
      setActionError(err.message || "Failed to delete material.");
    } finally {
      setDeletingId(null);
    }
  };

  const filteredMaterials = materials.filter((m) => {
    if (activeFilter === "all") return true;
    return m.material_type === activeFilter;
  });

  const getAcceptAttribute = () => {
    if (formData.material_type === "document") return ".pdf,application/pdf";
    if (formData.material_type === "archive") return ".zip,application/zip,application/x-zip-compressed";
    if (formData.material_type === "video") return ".mp4,.webm,video/mp4,video/webm";
    return "*";
  };

  const getTypeBadge = (type) => {
    switch (type) {
      case "document":
        return <span className="px-2 py-0.5 rounded text-sm font-bold uppercase tracking-wider bg-red-500/10 text-red-400 border border-red-500/20"><i className="bi bi-file-earmark-pdf mr-1"></i>PDF Notes</span>;
      case "archive":
        return <span className="px-2 py-0.5 rounded text-sm font-bold uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/20"><i className="bi bi-file-earmark-zip mr-1"></i>ZIP Bundle</span>;
      case "video":
        return <span className="px-2 py-0.5 rounded text-sm font-bold uppercase tracking-wider bg-blue-500/10 text-blue-400 border border-blue-500/20"><i className="bi bi-camera-video mr-1"></i>MP4/WebM</span>;
      case "youtube":
        return <span className="px-2 py-0.5 rounded text-sm font-bold uppercase tracking-wider bg-rose-500/10 text-rose-400 border border-rose-500/20"><i className="bi bi-youtube mr-1"></i>YouTube</span>;
      default:
        return null;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 overflow-y-auto">
      <div className="bg-gray-800 border border-gray-700 rounded-2xl max-w-4xl w-full p-4 sm:p-6 space-y-5 shadow-2xl my-8 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-700 pb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded text-sm font-bold uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/20">
                Course Materials
              </span>
              <span className="text-xs text-gray-400">{course?.category_label || course?.category}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              {course?.name}
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Manage protected syllabus PDFs, assignments, recorded MP4/WebM lessons, and YouTube lectures.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white p-2 rounded-lg hover:bg-gray-700/60 transition"
          >
            <i className="bi bi-x-lg text-lg"></i>
          </button>
        </div>

        {/* Notifications */}
        {actionSuccess && (
          <div className="p-3 bg-emerald-950/60 border border-emerald-800 text-emerald-200 text-xs rounded-lg flex items-center justify-between">
            <span className="flex items-center gap-2"><i className="bi bi-check-circle-fill text-emerald-400"></i>{actionSuccess}</span>
            <button onClick={() => setActionSuccess("")}><i className="bi bi-x-lg"></i></button>
          </div>
        )}
        {actionError && (
          <div className="p-3 bg-red-950/60 border border-red-800 text-red-200 text-xs rounded-lg flex items-center justify-between">
            <span className="flex items-center gap-2"><i className="bi bi-exclamation-triangle-fill text-red-400"></i>{actionError}</span>
            <button onClick={() => setActionError("")}><i className="bi bi-x-lg"></i></button>
          </div>
        )}

        {/* Add Material Toggle / Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 text-xs">
            {["all", "document", "archive", "video", "youtube"].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveFilter(tab)}
                className={`px-3 py-1.5 rounded-lg font-semibold uppercase tracking-wider transition cursor-pointer whitespace-nowrap text-sm ${
                  activeFilter === tab
                    ? "bg-amber-500 text-gray-950 shadow"
                    : "bg-gray-900 text-gray-400 hover:text-white"
                }`}
              >
                {tab === "all" ? "All Materials" : tab === "document" ? "PDFs" : tab === "archive" ? "ZIPs" : tab === "video" ? "Videos" : "YouTube"}
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              setShowAddForm(!showAddForm);
              setFormError("");
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
          >
            <i className={`bi ${showAddForm ? "bi-dash-lg" : "bi-plus-lg"} text-amber-400`}></i>
            {showAddForm ? "Close Upload Form" : "Upload / Add Material"}
          </button>
        </div>

        {/* ADD MATERIAL FORM */}
        {showAddForm && (
          <div className="p-4 bg-gray-900/90 border border-gray-700 rounded-xl space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <i className="bi bi-cloud-arrow-up text-amber-400"></i>
                Upload Resource or Add YouTube Video
              </h4>
              <span className="text-sm text-gray-400">
                Protected storage with student access gating
              </span>
            </div>

            {formError && (
              <div className="p-2.5 bg-red-950/60 border border-red-800 text-red-200 text-xs rounded-lg">
                {formError}
              </div>
            )}

            <form onSubmit={handleAddSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">
                    Material Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g. Chapter 1: Grammar Foundation (PDF)"
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">
                    Type *
                  </label>
                  <select
                    value={formData.material_type}
                    onChange={(e) => {
                      setFormData({ ...formData, material_type: e.target.value });
                      setSelectedFile(null);
                      setFormError("");
                    }}
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  >
                    <option value="document">PDF Document (Max 25 MB)</option>
                    <option value="archive">ZIP Archive Bundle (Max 50 MB)</option>
                    <option value="video">MP4/WebM Video (Max 100 MB)</option>
                    <option value="youtube">YouTube Video Link</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">
                  Description / Instructions (Optional)
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Notes or guidelines for students..."
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                ></textarea>
              </div>

              {formData.material_type === "youtube" ? (
                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">
                    YouTube Video URL *
                  </label>
                  <input
                    type="url"
                    required
                    value={formData.youtube_url}
                    onChange={(e) => setFormData({ ...formData, youtube_url: e.target.value })}
                    placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                    className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                  <p className="text-sm text-gray-400 mt-1">
                    Accepts standard, unlisted, or short YouTube video URLs.
                  </p>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">
                    Select File ({formData.material_type.toUpperCase()}) *
                  </label>
                  <input
                    type="file"
                    required
                    accept={getAcceptAttribute()}
                    onChange={handleFileChange}
                    className="w-full text-xs text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-gray-700 file:text-gray-200 hover:file:bg-gray-600 cursor-pointer"
                  />
                  <p className="text-sm text-gray-500 mt-1">
                    {formData.material_type === "document" && "Only .pdf files up to 25 MB."}
                    {formData.material_type === "archive" && "Only .zip bundles up to 50 MB."}
                    {formData.material_type === "video" && "Only .mp4 or .webm lesson recordings up to 100 MB."}
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-xs uppercase tracking-wider rounded-lg transition disabled:opacity-50 flex items-center gap-1.5"
                >
                  {submitting && <div className="animate-spin h-3.5 w-3.5 border-2 border-gray-950 border-t-transparent rounded-full"></div>}
                  Upload Material
                </button>
              </div>
            </form>
          </div>
        )}

        {/* INLINE VIDEO PREVIEW */}
        {previewVideo && (
          <div className="p-4 bg-gray-950 border border-gray-700 rounded-xl space-y-2">
            <div className="flex items-center justify-between pb-2 border-b border-gray-800">
              <h4 className="text-xs font-bold text-white flex items-center gap-2">
                <i className="bi bi-play-circle-fill text-amber-400"></i>
                Previewing: {previewVideo.title}
              </h4>
              <button
                onClick={() => setPreviewVideo(null)}
                className="text-gray-400 hover:text-white text-xs"
              >
                Close Preview
              </button>
            </div>
            {previewVideo.material_type === "youtube" ? (
              <div className="relative aspect-video rounded-lg overflow-hidden bg-black">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${previewVideo.youtube_id}`}
                  title={previewVideo.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                ></iframe>
              </div>
            ) : (
              <div className="rounded-lg overflow-hidden bg-black">
                <video
                  controls
                  controlsList="nodownload"
                  className="w-full max-h-96"
                  src={previewVideo.download_url}
                >
                  Your browser does not support HTML5 video streaming.
                </video>
              </div>
            )}
          </div>
        )}

        {/* MATERIALS LIST */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-gray-400">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-amber-500 mb-2"></div>
              <p className="text-xs">Loading materials...</p>
            </div>
          ) : error ? (
            <div className="p-6 text-center bg-gray-900/60 rounded-xl text-red-300 text-xs">
              {error}
            </div>
          ) : filteredMaterials.length === 0 ? (
            <div className="p-8 text-center bg-gray-900/40 border border-gray-700/60 rounded-xl text-gray-400">
              <i className="bi bi-folder-x text-3xl mb-2 inline-block text-gray-500"></i>
              <p className="text-sm font-semibold text-white">No materials available</p>
              <p className="text-xs mt-1">
                {activeFilter === "all"
                  ? "No study resources have been added to this course yet."
                  : `No ${activeFilter} materials found.`}
              </p>
            </div>
          ) : (
            filteredMaterials.map((mat) => (
              <div
                key={mat.id}
                className="p-3.5 bg-gray-900/70 border border-gray-700/70 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-gray-600 transition"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-gray-800 flex items-center justify-center text-lg shrink-0 mt-0.5">
                    {mat.material_type === "document" && <i className="bi bi-file-earmark-pdf-fill text-red-400"></i>}
                    {mat.material_type === "archive" && <i className="bi bi-file-earmark-zip-fill text-amber-400"></i>}
                    {mat.material_type === "video" && <i className="bi bi-film text-blue-400"></i>}
                    {mat.material_type === "youtube" && <i className="bi bi-youtube text-rose-500"></i>}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-white truncate">
                        {mat.title}
                      </h4>
                      {getTypeBadge(mat.material_type)}
                    </div>
                    {mat.description && (
                      <p className="text-xs text-gray-400 line-clamp-1">
                        {mat.description}
                      </p>
                    )}
                    <div className="flex items-center gap-3 text-sm text-gray-500">
                      {mat.file_size_formatted && (
                        <span><i className="bi bi-hdd mr-1"></i>{mat.file_size_formatted}</span>
                      )}
                      {mat.file_name && (
                        <span className="truncate max-w-xs"><i className="bi bi-paperclip mr-0.5"></i>{mat.file_name}</span>
                      )}
                      {mat.youtube_id && (
                        <span className="text-rose-400">ID: {mat.youtube_id}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {(mat.material_type === "video" || mat.material_type === "youtube") && (
                    <button
                      onClick={() => setPreviewVideo(mat)}
                      className="px-2.5 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer"
                      title="Preview video"
                    >
                      <i className="bi bi-play-circle text-amber-400"></i>
                      Watch
                    </button>
                  )}

                  {mat.download_url && (
                    <a
                      href={`${mat.download_url}?download=1`}
                      className="px-2.5 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
                      title="Download file"
                    >
                      <i className="bi bi-download text-emerald-400"></i>
                      Download
                    </a>
                  )}

                  <button
                    onClick={() => openEditModal(mat)}
                    className="p-1.5 text-gray-400 hover:text-amber-400 hover:bg-amber-500/10 rounded-lg transition cursor-pointer"
                    title="Edit title/description or replace file"
                  >
                    <i className="bi bi-pencil-square text-sm"></i>
                  </button>

                  <button
                    onClick={() => handleDelete(mat)}
                    disabled={deletingId === mat.id}
                    className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition cursor-pointer"
                    title="Delete material"
                  >
                    {deletingId === mat.id ? (
                      <div className="animate-spin h-3.5 w-3.5 border-2 border-red-400 border-t-transparent rounded-full"></div>
                    ) : (
                      <i className="bi bi-trash3 text-sm"></i>
                    )}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-700 pt-3 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
          >
            Close
          </button>
        </div>

        {/* EDIT / REPLACE MATERIAL MODAL */}
        {editingMaterial && (
          <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/80 p-3 sm:p-4">
            <div className="bg-gray-800 border border-gray-700 rounded-xl max-w-lg w-full p-4 sm:p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-700 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <i className="bi bi-pencil-square text-amber-400"></i>
                  Edit Material & Details
                </h3>
                <button
                  onClick={() => setEditingMaterial(null)}
                  className="text-gray-400 hover:text-white"
                >
                  <i className="bi bi-x-lg text-sm"></i>
                </button>
              </div>

              {editError && (
                <div className="p-2.5 bg-red-950/60 border border-red-800 text-red-200 text-xs rounded-lg">
                  {editError}
                </div>
              )}

              <form onSubmit={handleEditSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={editFormData.title}
                    onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-white text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={editFormData.description}
                    onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-white text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  ></textarea>
                </div>

                {editingMaterial.material_type === "youtube" ? (
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">
                      YouTube Video URL *
                    </label>
                    <input
                      type="url"
                      required
                      value={editFormData.youtube_url}
                      onChange={(e) => setEditFormData({ ...editFormData, youtube_url: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-white text-xs sm:text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1">
                      Replace File (Optional)
                    </label>
                    <input
                      type="file"
                      accept={
                        editingMaterial.material_type === "document"
                          ? ".pdf,application/pdf"
                          : editingMaterial.material_type === "archive"
                          ? ".zip,application/zip,application/x-zip-compressed"
                          : ".mp4,.webm,video/mp4,video/webm"
                      }
                      onChange={(e) => setReplaceFile(e.target.files?.[0] || null)}
                      className="w-full text-xs text-gray-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-gray-700 file:text-gray-200 hover:file:bg-gray-600 cursor-pointer"
                    />
                    <p className="text-sm text-gray-400 mt-1">
                      Current file: {editingMaterial.file_name || "None"}. Select a new file only if replacing.
                    </p>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-gray-700">
                  <button
                    type="button"
                    onClick={() => setEditingMaterial(null)}
                    className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={editSubmitting}
                    className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-xs uppercase tracking-wider rounded-lg transition disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                  >
                    {editSubmitting && <div className="animate-spin h-3.5 w-3.5 border-2 border-gray-950 border-t-transparent rounded-full"></div>}
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
