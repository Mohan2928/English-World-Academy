import React, { useState } from "react";
import {
  useAdminReviews,
  useUpdateReviewMutation,
  useDeleteReviewMutation,
} from "../../hooks/queries/useAdminQueries";

export default function AdminReviews() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState(""); // "" = all, "true" = approved, "false" = pending

  // Edit Modal State
  const [editingReview, setEditingReview] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", rating: 5, message: "", approved: false });
  const [editError, setEditError] = useState("");

  // Delete Modal State
  const [deletingReview, setDeletingReview] = useState(null);

  // Queries & Mutations
  const {
    data: reviews = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminReviews({
    search: searchTerm,
    approved: statusFilter,
  });

  const updateMutation = useUpdateReviewMutation();
  const deleteMutation = useDeleteReviewMutation();

  const handleToggleApprove = async (review) => {
    try {
      await updateMutation.mutateAsync({
        id: review.id,
        approved: !review.approved,
      });
    } catch (err) {
      alert(err?.message || "Failed to update review status.");
    }
  };

  const openEditModal = (review) => {
    setEditingReview(review);
    setEditForm({
      name: review.name,
      rating: review.rating,
      message: review.message,
      approved: review.approved,
    });
    setEditError("");
  };

  const closeEditModal = () => {
    setEditingReview(null);
    setEditError("");
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editForm.name.trim()) {
      setEditError("Reviewer name is required.");
      return;
    }
    if (!editForm.message.trim()) {
      setEditError("Review message is required.");
      return;
    }
    const ratingNum = Number(editForm.rating);
    if (ratingNum < 1 || ratingNum > 5) {
      setEditError("Rating must be between 1 and 5.");
      return;
    }

    try {
      await updateMutation.mutateAsync({
        id: editingReview.id,
        name: editForm.name.trim(),
        rating: ratingNum,
        message: editForm.message.trim(),
        approved: editForm.approved,
      });
      closeEditModal();
    } catch (err) {
      setEditError(err?.message || "Failed to update review.");
    }
  };

  const openDeleteModal = (review) => {
    setDeletingReview(review);
  };

  const closeDeleteModal = () => {
    setDeletingReview(null);
  };

  const handleConfirmDelete = async () => {
    if (!deletingReview) return;
    try {
      await deleteMutation.mutateAsync(deletingReview.id);
      closeDeleteModal();
    } catch (err) {
      alert(err?.message || "Failed to delete review.");
    }
  };

  const renderStars = (rating) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <i
          key={i}
          className={`bi ${i <= rating ? "bi-star-fill text-amber-400" : "bi-star text-gray-600"}`}
        ></i>
      );
    }
    return <span className="inline-flex gap-0.5">{stars}</span>;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <i className="bi bi-star-fill text-amber-400"></i>
            Review Moderation
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Moderate, edit, approve, or delete student testimonials and feedback.
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <i className="bi bi-search absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"></i>
          <input
            type="text"
            placeholder="Search by reviewer name or message..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-400 focus:outline-none focus:border-amber-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200 focus:outline-none focus:border-amber-500"
        >
          <option value="">All Statuses</option>
          <option value="false">Pending Moderation</option>
          <option value="true">Approved</option>
        </select>
      </div>

      {/* Reviews List */}
      {isLoading ? (
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-12 text-center text-gray-400">
          <i className="bi bi-arrow-repeat text-2xl animate-spin inline-block mb-2"></i>
          <p>Loading reviews...</p>
        </div>
      ) : isError ? (
        <div className="bg-red-950/40 border border-red-800 rounded-xl p-6 text-center text-red-300">
          <i className="bi bi-exclamation-triangle text-2xl mb-2 inline-block"></i>
          <p>{error?.message || "Failed to load reviews."}</p>
          <button
            onClick={() => refetch()}
            className="mt-3 px-4 py-1.5 bg-red-800 hover:bg-red-700 text-white text-xs font-semibold rounded-lg transition"
          >
            Retry
          </button>
        </div>
      ) : reviews.length === 0 ? (
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-12 text-center text-gray-400">
          <i className="bi bi-chat-square-quote text-4xl mb-3 inline-block text-gray-600"></i>
          <p className="text-base font-semibold text-gray-300">No reviews found</p>
          <p className="text-xs text-gray-500 mt-1">
            {searchTerm || statusFilter
              ? "Try adjusting your search or status filter."
              : "No student reviews have been submitted yet."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reviews.map((review) => (
            <div
              key={review.id}
              className={`bg-gray-800 border rounded-xl p-5 flex flex-col justify-between transition ${
                review.approved
                  ? "border-gray-700 hover:border-gray-600"
                  : "border-amber-500/40 bg-amber-950/10 hover:border-amber-500/60"
              }`}
            >
              <div>
                {/* Header: Name, Status Badge, Rating */}
                <div className="flex items-start justify-between gap-3 mb-2.5">
                  <div>
                    <h3 className="font-semibold text-white text-base leading-tight">
                      {review.name}
                    </h3>
                    <div className="mt-1 flex items-center gap-2">
                      {renderStars(review.rating)}
                      <span className="text-xs text-gray-400">
                        ({review.rating}/5)
                      </span>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 text-xs font-semibold rounded-full shrink-0 flex items-center gap-1 ${
                      review.approved
                        ? "bg-emerald-950/80 text-emerald-400 border border-emerald-800/60"
                        : "bg-amber-950/80 text-amber-400 border border-amber-800/60"
                    }`}
                  >
                    <i
                      className={`bi ${
                        review.approved ? "bi-check-circle-fill" : "bi-clock-fill"
                      } text-[10px]`}
                    ></i>
                    {review.approved ? "Approved" : "Pending"}
                  </span>
                </div>

                {/* Message Body */}
                <p className="text-sm text-gray-300 bg-gray-900/60 p-3 rounded-lg border border-gray-700/50 italic mb-4 leading-relaxed">
                  "{review.message}"
                </p>
              </div>

              {/* Footer: Date & Action Controls */}
              <div className="pt-3 border-t border-gray-700/60 flex items-center justify-between gap-2">
                <span className="text-[11px] text-gray-500">
                  {review.created_at
                    ? new Date(review.created_at).toLocaleDateString("en-IN", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })
                    : ""}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleToggleApprove(review)}
                    disabled={updateMutation.isPending}
                    title={review.approved ? "Unapprove review" : "Approve review"}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition flex items-center gap-1 cursor-pointer ${
                      review.approved
                        ? "bg-gray-700 hover:bg-gray-600 text-gray-300"
                        : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm"
                    }`}
                  >
                    <i
                      className={`bi ${
                        review.approved ? "bi-x-circle" : "bi-check2-circle"
                      }`}
                    ></i>
                    {review.approved ? "Unapprove" : "Approve"}
                  </button>

                  <button
                    onClick={() => openEditModal(review)}
                    title="Edit review"
                    className="p-1.5 text-gray-300 hover:text-white bg-gray-700 hover:bg-gray-600 rounded-lg transition cursor-pointer"
                  >
                    <i className="bi bi-pencil-square text-sm"></i>
                  </button>

                  <button
                    onClick={() => openDeleteModal(review)}
                    title="Delete review"
                    className="p-1.5 text-red-400 hover:text-red-300 bg-red-950/40 hover:bg-red-900/60 border border-red-800/40 rounded-lg transition cursor-pointer"
                  >
                    <i className="bi bi-trash text-sm"></i>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Review Modal */}
      {editingReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-gray-800 border border-gray-700 rounded-xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-700">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <i className="bi bi-pencil-square text-amber-400"></i>
                Edit Review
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

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Reviewer Name
                </label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Rating (1 to 5 Stars)
                </label>
                <select
                  value={editForm.rating}
                  onChange={(e) => setEditForm({ ...editForm, rating: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500"
                >
                  <option value={5}>5 - Excellent</option>
                  <option value={4}>4 - Very Good</option>
                  <option value={3}>3 - Good</option>
                  <option value={2}>2 - Fair</option>
                  <option value={1}>1 - Poor</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Review Message
                </label>
                <textarea
                  rows={4}
                  value={editForm.message}
                  onChange={(e) => setEditForm({ ...editForm, message: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-sm text-white focus:outline-none focus:border-amber-500 resize-none"
                  required
                ></textarea>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="modal-approved-checkbox"
                  checked={editForm.approved}
                  onChange={(e) => setEditForm({ ...editForm, approved: e.target.checked })}
                  className="w-4 h-4 rounded text-amber-500 bg-gray-900 border-gray-700 focus:ring-amber-500"
                />
                <label htmlFor="modal-approved-checkbox" className="text-sm text-gray-200">
                  Approved for public display
                </label>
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
                  disabled={updateMutation.isPending}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-gray-950 text-sm font-bold rounded-lg transition flex items-center gap-1.5"
                >
                  {updateMutation.isPending && (
                    <i className="bi bi-arrow-repeat animate-spin"></i>
                  )}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-gray-800 border border-gray-700 rounded-xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-red-400">
              <i className="bi bi-exclamation-triangle-fill text-2xl"></i>
              <h2 className="text-lg font-bold text-white">Delete Review</h2>
            </div>

            <p className="text-sm text-gray-300">
              Are you sure you want to permanently delete the review from{" "}
              <strong className="text-white">{deletingReview.name}</strong>?
            </p>

            <div className="bg-gray-900 p-3 rounded-lg border border-gray-700 text-xs text-gray-400 italic">
              "{deletingReview.message}"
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
