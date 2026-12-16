import React, { useState, useEffect, useCallback } from "react";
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
  await fetch(resolveApiUrl("/api/csrf/"), { credentials: "include" });
  return getCookie("csrftoken");
}

export default function AdminCMS() {
  const [activeTab, setActiveTab] = useState("pages"); // 'pages' | 'banners' | 'faqs' | 'announcements'
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [feedback, setFeedback] = useState({ text: "", isError: false });

  // Modals state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({});
  const [bannerFile, setBannerFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const fetchCMSData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/${activeTab}/`), { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data) ? data : []);
      } else {
        setItems([]);
      }
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    fetchCMSData();
  }, [fetchCMSData]);

  const handleTogglePublish = async (item) => {
    try {
      const csrf = await getCsrfToken();
      const res = await fetch(resolveApiUrl(`/api/admin/${activeTab}/${item.id}/`), {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrf },
        body: JSON.stringify({ is_published: !item.is_published }),
      });
      if (!res.ok) throw new Error("Failed to update status.");
      fetchCMSData();
      setFeedback({ text: `Updated status for '${item.title || item.question}'`, isError: false });
    } catch (err) {
      setFeedback({ text: err.message, isError: true });
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Are you sure you want to delete '${item.title || item.question}'?`)) return;
    try {
      const csrf = await getCsrfToken();
      const res = await fetch(resolveApiUrl(`/api/admin/${activeTab}/${item.id}/`), {
        method: "DELETE",
        credentials: "include",
        headers: { "X-CSRFToken": csrf },
      });
      if (!res.ok) throw new Error("Failed to delete.");
      fetchCMSData();
      setFeedback({ text: "Item deleted successfully.", isError: false });
    } catch (err) {
      setFeedback({ text: err.message, isError: true });
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    setFeedback({ text: "", isError: false });

    try {
      const csrf = await getCsrfToken();
      const isBanner = activeTab === "banners";
      let body;
      let headers = { "X-CSRFToken": csrf };

      if (isBanner) {
        body = new FormData();
        Object.entries(formData).forEach(([k, v]) => {
          body.append(k, v);
        });
        if (bannerFile) {
          body.append("image", bannerFile);
        }
      } else {
        headers["Content-Type"] = "application/json";
        body = JSON.stringify(formData);
      }

      const method = editingItem ? "PATCH" : "POST";
      const url = editingItem
        ? `/api/admin/${activeTab}/${editingItem.id}/`
        : `/api/admin/${activeTab}/`;

      const res = await fetch(resolveApiUrl(url), {
        method,
        credentials: "include",
        headers,
        body,
      });

      const resData = await res.json().catch(() => ({}));
      if (!res.ok) {
        const first = Object.values(resData).flat().find(Boolean);
        throw new Error(first || "Failed to save item.");
      }

      setCreateModalOpen(false);
      setEditingItem(null);
      setFormData({});
      setBannerFile(null);
      fetchCMSData();
      setFeedback({ text: "Content saved successfully!", isError: false });
    } catch (err) {
      setFormError(err.message);
      setFeedback({ text: err.message, isError: true });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            Content Management (CMS)
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Manage custom website pages, homepage banners, FAQs, and announcements.
          </p>
        </div>

        <button
          onClick={() => {
            setEditingItem(null);
            setFormData(
              activeTab === "pages"
                ? { title: "", slug: "", content: "", seo_title: "", seo_description: "", is_published: true }
                : activeTab === "banners"
                ? { title: "", description: "", link_url: "", display_order: 0, is_published: true }
                : activeTab === "faqs"
                ? { question: "", answer: "", category: "General", display_order: 0, is_published: true }
                : { title: "", content: "", badge_label: "Notice", is_published: true }
            );
            setBannerFile(null);
            setCreateModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold text-xs uppercase tracking-wider rounded-lg transition shadow cursor-pointer"
        >
          <i className="bi bi-plus-lg text-sm"></i>
          Add New {activeTab === "pages" ? "Page" : activeTab === "banners" ? "Banner" : activeTab === "faqs" ? "FAQ" : "Notice"}
        </button>
      </div>

      {feedback.text && (
        <div
          className={`p-3 rounded-lg text-xs font-semibold flex items-center justify-between ${
            feedback.isError ? "bg-red-950/60 border border-red-800 text-red-200" : "bg-emerald-950/60 border border-emerald-800 text-emerald-200"
          }`}
        >
          <span>{feedback.text}</span>
          <button onClick={() => setFeedback({ text: "", isError: false })}><i className="bi bi-x-lg"></i></button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-700 pb-2 overflow-x-auto text-xs font-semibold">
        {[
          { id: "pages", label: "Pages", icon: "bi-file-earmark-text" },
          { id: "banners", label: "Homepage Banners", icon: "bi-card-image" },
          { id: "faqs", label: "FAQs", icon: "bi-question-circle" },
          { id: "announcements", label: "Announcements & Notices", icon: "bi-megaphone" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              setFeedback({ text: "", isError: false });
            }}
            className={`px-3 py-2 rounded-lg transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === tab.id
                ? "bg-amber-500 text-gray-950 shadow font-bold"
                : "text-gray-400 hover:text-white hover:bg-gray-800"
            }`}
          >
            <i className={`bi ${tab.icon}`}></i>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Table / List */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden shadow">
        {loading ? (
          <div className="p-8 text-center text-gray-400 text-sm">Loading CMS content...</div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-gray-400 text-sm">No items found in {activeTab}.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-300">
              <thead className="bg-gray-900/60 text-gray-400 uppercase text-sm tracking-wider border-b border-gray-700">
                <tr>
                  <th className="py-3 px-4">Title / Item</th>
                  <th className="py-3 px-4">Details</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-750/50">
                    <td className="py-3.5 px-4 font-bold text-white max-w-xs truncate">
                      {item.title || item.question}
                    </td>
                    <td className="py-3.5 px-4 text-gray-400">
                      {activeTab === "pages" && <span>Slug: /{item.slug}</span>}
                      {activeTab === "banners" && <span>Order: #{item.display_order}</span>}
                      {activeTab === "faqs" && <span>Category: {item.category} • #{item.display_order}</span>}
                      {activeTab === "announcements" && <span>Badge: {item.badge_label} • {item.published_date}</span>}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => handleTogglePublish(item)}
                        className={`px-2 py-0.5 rounded text-sm font-bold uppercase tracking-wider cursor-pointer transition ${
                          item.is_published
                            ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                            : "bg-gray-700 text-gray-400 border border-gray-600"
                        }`}
                      >
                        {item.is_published ? "Published" : "Draft"}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <button
                        onClick={() => {
                          setEditingItem(item);
                          setFormData(item);
                          setCreateModalOpen(true);
                        }}
                        className="p-1.5 text-gray-400 hover:text-amber-400 hover:bg-gray-700 rounded transition cursor-pointer"
                        title="Edit Item"
                      >
                        <i className="bi bi-pencil-square"></i>
                      </button>
                      <button
                        onClick={() => handleDelete(item)}
                        className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-gray-700 rounded transition cursor-pointer"
                        title="Delete Item"
                      >
                        <i className="bi bi-trash3"></i>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CREATE / EDIT MODAL */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
          <div className="bg-gray-800 border border-gray-700 rounded-xl max-w-lg w-full p-5 space-y-4 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-gray-700 pb-3">
              <h3 className="text-sm font-bold text-white">
                {editingItem ? "Edit" : "Create"} {activeTab === "pages" ? "Page" : activeTab === "banners" ? "Banner" : activeTab === "faqs" ? "FAQ" : "Announcement"}
              </h3>
              <button onClick={() => setCreateModalOpen(false)} className="text-gray-400 hover:text-white">
                <i className="bi bi-x-lg"></i>
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-3 text-xs">
              {formError && (
                <div className="p-3 bg-red-950/60 border border-red-700 text-red-200 rounded-lg font-medium">
                  {formError}
                </div>
              )}
              {activeTab === "pages" && (
                <>
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Page Title *</label>
                    <input
                      type="text"
                      required
                      value={formData.title || ""}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Slug (URL Path) *</label>
                    <input
                      type="text"
                      required
                      value={formData.slug || ""}
                      onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                      placeholder="e.g. privacy-policy"
                      className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Page Content</label>
                    <textarea
                      rows={5}
                      value={formData.content || ""}
                      onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white font-mono"
                    ></textarea>
                  </div>
                </>
              )}

              {activeTab === "banners" && (
                <>
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Banner Title *</label>
                    <input
                      type="text"
                      required
                      value={formData.title || ""}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Description / Subtitle</label>
                    <textarea
                      rows={2}
                      value={formData.description || ""}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white"
                    ></textarea>
                  </div>
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Banner Image {editingItem ? "(Optional if keeping current)" : "*"} (Max 5MB)</label>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      required={!editingItem}
                      onChange={(e) => setBannerFile(e.target.files?.[0] || null)}
                      className="w-full text-gray-400 file:mr-3 file:py-1 file:px-2 file:rounded file:bg-gray-700 file:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Display Order</label>
                    <input
                      type="number"
                      value={formData.display_order ?? 0}
                      onChange={(e) => setFormData({ ...formData, display_order: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white"
                    />
                  </div>
                </>
              )}

              {activeTab === "faqs" && (
                <>
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Question *</label>
                    <input
                      type="text"
                      required
                      value={formData.question || ""}
                      onChange={(e) => setFormData({ ...formData, question: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Answer *</label>
                    <textarea
                      rows={4}
                      required
                      value={formData.answer || ""}
                      onChange={(e) => setFormData({ ...formData, answer: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white"
                    ></textarea>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-gray-300 font-semibold mb-1">Category</label>
                      <input
                        type="text"
                        value={formData.category || "General"}
                        onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                        className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-gray-300 font-semibold mb-1">Display Order</label>
                      <input
                        type="number"
                        value={formData.display_order ?? 0}
                        onChange={(e) => setFormData({ ...formData, display_order: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white"
                      />
                    </div>
                  </div>
                </>
              )}

              {activeTab === "announcements" && (
                <>
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Announcement Title *</label>
                    <input
                      type="text"
                      required
                      value={formData.title || ""}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Notice Badge Label</label>
                    <input
                      type="text"
                      value={formData.badge_label || "Notice"}
                      onChange={(e) => setFormData({ ...formData, badge_label: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Notice Content *</label>
                    <textarea
                      rows={4}
                      required
                      value={formData.content || ""}
                      onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded text-white"
                    ></textarea>
                  </div>
                </>
              )}

              <div className="pt-3 border-t border-gray-700 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-white rounded font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-gray-950 font-bold rounded cursor-pointer"
                >
                  {submitting ? "Saving..." : "Save Content"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
