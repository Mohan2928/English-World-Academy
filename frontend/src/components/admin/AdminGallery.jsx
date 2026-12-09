import React, { useState } from "react";
import {
  useAdminGallery,
  useUploadGalleryImageMutation,
  useUpdateGalleryTitleMutation,
  useDeleteGalleryImageMutation,
} from "../../hooks/queries/useAdminQueries";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export default function AdminGallery() {
  const [searchTerm, setSearchTerm] = useState("");

  // Upload Modal State
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadPreview, setUploadPreview] = useState(null);
  const [uploadError, setUploadError] = useState("");

  // Edit Title Modal State
  const [editingImage, setEditingImage] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editError, setEditError] = useState("");

  // Delete Modal State
  const [deletingImage, setDeletingImage] = useState(null);

  // Queries & Mutations
  const {
    data: images = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminGallery({
    search: searchTerm,
  });

  const uploadMutation = useUploadGalleryImageMutation();
  const updateTitleMutation = useUpdateGalleryTitleMutation();
  const deleteMutation = useDeleteGalleryImageMutation();

  // Handle File Selection with 5 MB & format validation
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setUploadError("");

    if (!file) {
      setUploadFile(null);
      setUploadPreview(null);
      return;
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setUploadError("Invalid image type. Please select a JPEG, PNG, WEBP, or GIF image.");
      e.target.value = "";
      setUploadFile(null);
      setUploadPreview(null);
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setUploadError(
        `File size (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds the maximum allowed 5 MB limit.`
      );
      e.target.value = "";
      setUploadFile(null);
      setUploadPreview(null);
      return;
    }

    setUploadFile(file);
    const reader = new FileReader();
    reader.onload = () => setUploadPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const openUploadModal = () => {
    setUploadTitle("");
    setUploadFile(null);
    setUploadPreview(null);
    setUploadError("");
    setShowUploadModal(true);
  };

  const closeUploadModal = () => {
    setShowUploadModal(false);
    setUploadTitle("");
    setUploadFile(null);
    setUploadPreview(null);
    setUploadError("");
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!uploadTitle.trim()) {
      setUploadError("Image title is required.");
      return;
    }
    if (!uploadFile) {
      setUploadError("Please select an image file to upload.");
      return;
    }
    if (uploadFile.size > MAX_FILE_SIZE_BYTES) {
      setUploadError("Maximum file size is 5 MB.");
      return;
    }

    const formData = new FormData();
    formData.append("title", uploadTitle.trim());
    formData.append("image", uploadFile);

    try {
      await uploadMutation.mutateAsync(formData);
      closeUploadModal();
    } catch (err) {
      setUploadError(err?.message || "Failed to upload image. Please try again.");
    }
  };

  const openEditModal = (image) => {
    setEditingImage(image);
    setEditTitle(image.title);
    setEditError("");
  };

  const closeEditModal = () => {
    setEditingImage(null);
    setEditTitle("");
    setEditError("");
  };

  const handleSaveTitle = async (e) => {
    e.preventDefault();
    if (!editTitle.trim()) {
      setEditError("Image title cannot be blank.");
      return;
    }

    try {
      await updateTitleMutation.mutateAsync({
        id: editingImage.id,
        title: editTitle.trim(),
      });
      closeEditModal();
    } catch (err) {
      setEditError(err?.message || "Failed to update image title.");
    }
  };

  const openDeleteModal = (image) => {
    setDeletingImage(image);
  };

  const closeDeleteModal = () => {
    setDeletingImage(null);
  };

  const handleConfirmDelete = async () => {
    if (!deletingImage) return;
    try {
      await deleteMutation.mutateAsync(deletingImage.id);
      closeDeleteModal();
    } catch (err) {
      alert(err?.message || "Failed to delete image.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <i className="bi bi-images text-amber-400"></i>
            Gallery Management
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Upload new classroom and event photos, edit titles, and manage the academy gallery.
          </p>
        </div>

        <button
          onClick={openUploadModal}
          className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-gray-950 text-sm font-bold rounded-lg transition flex items-center gap-2 cursor-pointer shadow-md self-start sm:self-auto"
        >
          <i className="bi bi-cloud-arrow-up-fill text-base"></i>
          Upload Photo
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-4 flex items-center gap-3">
        <div className="relative flex-1">
          <i className="bi bi-search absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"></i>
          <input
            type="text"
            placeholder="Search gallery photos by title..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-400 focus:outline-none focus:border-amber-500"
          />
        </div>
        {searchTerm && (
          <button
            onClick={() => setSearchTerm("")}
            className="text-xs text-gray-400 hover:text-white px-2.5 py-1.5 bg-gray-700 rounded-lg"
          >
            Clear
          </button>
        )}
      </div>

      {/* Gallery Grid */}
      {isLoading ? (
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-12 text-center text-gray-400">
          <i className="bi bi-arrow-repeat text-2xl animate-spin inline-block mb-2"></i>
          <p>Loading gallery images...</p>
        </div>
      ) : isError ? (
        <div className="bg-red-950/40 border border-red-800 rounded-xl p-6 text-center text-red-300">
          <i className="bi bi-exclamation-triangle text-2xl mb-2 inline-block"></i>
          <p>{error?.message || "Failed to load gallery images."}</p>
          <button
            onClick={() => refetch()}
            className="mt-3 px-4 py-1.5 bg-red-800 hover:bg-red-700 text-white text-xs font-semibold rounded-lg transition"
          >
            Retry
          </button>
        </div>
      ) : images.length === 0 ? (
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-12 text-center text-gray-400">
          <i className="bi bi-images text-4xl mb-3 inline-block text-gray-600"></i>
          <p className="text-base font-semibold text-gray-300">No gallery images found</p>
          <p className="text-xs text-gray-500 mt-1">
            {searchTerm
              ? "No photos match your search query."
              : "Click 'Upload Photo' to add your first photo."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {images.map((item) => (
            <div
              key={item.id}
              className="bg-gray-800 border border-gray-700 hover:border-gray-600 rounded-xl overflow-hidden flex flex-col justify-between group transition shadow-sm"
            >
              <div className="relative aspect-4/3 bg-gray-900 overflow-hidden">
                <img
                  src={item.image_url || item.image}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  loading="lazy"
                />
              </div>

              <div className="p-3.5 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-semibold text-white text-sm line-clamp-1" title={item.title}>
                    {item.title}
                  </h3>
                  <p className="text-[11px] text-gray-500 mt-1">
                    {item.uploaded_at
                      ? new Date(item.uploaded_at).toLocaleDateString("en-IN", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })
                      : ""}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-gray-700/60 flex items-center justify-end gap-1.5">
                  <button
                    onClick={() => openEditModal(item)}
                    title="Edit image title"
                    className="p-1.5 text-gray-300 hover:text-white bg-gray-700 hover:bg-gray-600 rounded-lg transition cursor-pointer text-xs flex items-center gap-1"
                  >
                    <i className="bi bi-pencil-square"></i>
                    <span>Edit</span>
                  </button>

                  <button
                    onClick={() => openDeleteModal(item)}
                    title="Delete image"
                    className="p-1.5 text-red-400 hover:text-red-300 bg-red-950/40 hover:bg-red-900/60 border border-red-800/40 rounded-lg transition cursor-pointer text-xs flex items-center gap-1"
                  >
                    <i className="bi bi-trash"></i>
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Image Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-gray-800 border border-gray-700 rounded-xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-700">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <i className="bi bi-cloud-arrow-up text-amber-400"></i>
                Upload Gallery Photo
              </h2>
              <button
                onClick={closeUploadModal}
                className="text-gray-400 hover:text-white p-1 rounded-lg"
              >
                <i className="bi bi-x-lg"></i>
              </button>
            </div>

            {uploadError && (
              <div className="p-3 bg-red-950/60 border border-red-800 rounded-lg text-xs text-red-200">
                {uploadError}
              </div>
            )}

            <form onSubmit={handleUploadSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Photo Title *
                </label>
                <input
                  type="text"
                  placeholder="e.g., Spoken English Interactive Batch 2026"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Select Photo File (Max 5 MB, JPEG/PNG/WEBP/GIF) *
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="w-full text-xs text-gray-400 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-gray-700 file:text-gray-200 hover:file:bg-gray-600 cursor-pointer bg-gray-900 border border-gray-700 rounded-lg p-2"
                  required
                />
              </div>

              {uploadPreview && (
                <div className="space-y-1">
                  <span className="text-[11px] text-gray-400">Preview:</span>
                  <div className="max-h-48 overflow-hidden rounded-lg border border-gray-700 bg-gray-900 flex items-center justify-center">
                    <img
                      src={uploadPreview}
                      alt="Upload Preview"
                      className="max-h-48 w-auto object-contain"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-700">
                <button
                  type="button"
                  onClick={closeUploadModal}
                  className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-200 text-sm font-semibold rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadMutation.isPending}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-gray-950 text-sm font-bold rounded-lg transition flex items-center gap-1.5"
                >
                  {uploadMutation.isPending && (
                    <i className="bi bi-arrow-repeat animate-spin"></i>
                  )}
                  Upload Photo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Title Modal */}
      {editingImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-gray-800 border border-gray-700 rounded-xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-700">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <i className="bi bi-pencil-square text-amber-400"></i>
                Edit Photo Title
              </h2>
              <button
                onClick={closeEditModal}
                className="text-gray-400 hover:text-white p-1 rounded-lg"
              >
                <i className="bi bi-x-lg"></i>
              </button>
            </div>

            {editError && (
              <div className="p-3 bg-red-950/60 border border-red-800 rounded-lg text-xs text-red-200">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveTitle} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-700">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-200 text-sm font-semibold rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateTitleMutation.isPending}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-gray-950 text-sm font-bold rounded-lg transition flex items-center gap-1.5"
                >
                  {updateTitleMutation.isPending && (
                    <i className="bi bi-arrow-repeat animate-spin"></i>
                  )}
                  Save Title
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-gray-800 border border-gray-700 rounded-xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-red-400">
              <i className="bi bi-exclamation-triangle-fill text-2xl"></i>
              <h2 className="text-lg font-bold text-white">Delete Photo</h2>
            </div>

            <p className="text-sm text-gray-300">
              Are you sure you want to permanently delete{" "}
              <strong className="text-white">"{deletingImage.title}"</strong> from the gallery?
            </p>

            <div className="aspect-video w-full rounded-lg overflow-hidden bg-gray-900 border border-gray-700">
              <img
                src={deletingImage.image_url || deletingImage.image}
                alt={deletingImage.title}
                className="w-full h-full object-cover"
              />
            </div>

            <p className="text-xs text-red-300">
              This action cannot be undone.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deleteMutation.isPending}
                className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-200 text-sm font-semibold rounded-lg transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleteMutation.isPending}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-sm font-bold rounded-lg transition flex items-center gap-1.5"
              >
                {deleteMutation.isPending && (
                  <i className="bi bi-arrow-repeat animate-spin"></i>
                )}
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
