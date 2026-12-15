import React, { useCallback, useEffect, useState } from "react";
import { resolveApiUrl } from "../../services/apiClient";

export default function CourseMaterialsModal({ courseId, courseName, onClose }) {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [playingVideo, setPlayingVideo] = useState(null);

  const fetchMaterials = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(resolveApiUrl(`/api/students/courses/${courseId}/materials/`), {
        credentials: "include",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "Unable to load study materials.");
      }
      const data = await res.json();
      setMaterials(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Failed to load study materials.");
      setMaterials([]);
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchMaterials();
  }, [fetchMaterials]);

  const filtered = materials.filter((m) => {
    if (activeFilter === "all") return true;
    return m.material_type === activeFilter;
  });

  const getTypeBadge = (type) => {
    switch (type) {
      case "document":
        return <span className="px-2 py-0.5 rounded text-sm font-bold uppercase tracking-wider bg-red-100 text-red-700"><i className="bi bi-file-earmark-pdf mr-1"></i>PDF Notes</span>;
      case "archive":
        return <span className="px-2 py-0.5 rounded text-sm font-bold uppercase tracking-wider bg-amber-100 text-amber-700"><i className="bi bi-file-earmark-zip mr-1"></i>ZIP Bundle</span>;
      case "video":
        return <span className="px-2 py-0.5 rounded text-sm font-bold uppercase tracking-wider bg-blue-100 text-blue-700"><i className="bi bi-camera-video mr-1"></i>Recorded Video</span>;
      case "youtube":
        return <span className="px-2 py-0.5 rounded text-sm font-bold uppercase tracking-wider bg-rose-100 text-rose-700"><i className="bi bi-youtube mr-1"></i>YouTube</span>;
      default:
        return null;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full p-4 sm:p-6 space-y-5 shadow-2xl my-8 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-sm font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                Enrolled Access
              </span>
              <span className="text-xs text-gray-500 font-medium">Study Materials & Curriculum</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900">
              {courseName}
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
              Access lecture notes, downloadable assignments, lesson recordings, and video lectures.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700 p-2 rounded-lg hover:bg-gray-100 transition cursor-pointer"
          >
            <i className="bi bi-x-lg text-lg"></i>
          </button>
        </div>

        {/* Filter Navigation */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {[
            { id: "all", label: "All Materials" },
            { id: "document", label: "PDF Notes" },
            { id: "archive", label: "ZIP Bundles" },
            { id: "video", label: "Recorded Lessons" },
            { id: "youtube", label: "YouTube Lessons" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer whitespace-nowrap text-xs ${
                activeFilter === tab.id
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ACTIVE VIDEO PLAYER */}
        {playingVideo && (
          <div className="p-4 bg-gray-900 rounded-xl space-y-3 text-white">
            <div className="flex items-center justify-between pb-2 border-b border-gray-800">
              <div className="flex items-center gap-2">
                <i className="bi bi-play-circle-fill text-emerald-400 text-lg"></i>
                <h4 className="text-sm font-bold truncate max-w-md">
                  {playingVideo.title}
                </h4>
              </div>
              <button
                onClick={() => setPlayingVideo(null)}
                className="text-gray-400 hover:text-white text-xs font-semibold px-2 py-1 bg-gray-800 rounded"
              >
                Close Player
              </button>
            </div>

            {playingVideo.material_type === "youtube" ? (
              <div className="relative aspect-video rounded-lg overflow-hidden bg-black">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${playingVideo.youtube_id}`}
                  title={playingVideo.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                ></iframe>
              </div>
            ) : (
              <div className="rounded-lg overflow-hidden bg-black flex justify-center">
                <video
                  controls
                  autoPlay
                  controlsList="nodownload"
                  className="w-full max-h-96"
                  src={playingVideo.download_url}
                >
                  Your browser does not support HTML5 video streaming.
                </video>
              </div>
            )}
            {playingVideo.description && (
              <p className="text-xs text-gray-300 italic pt-1">
                {playingVideo.description}
              </p>
            )}
          </div>
        )}

        {/* MATERIALS LIST */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-gray-500">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-600 mb-2"></div>
              <p className="text-xs">Loading course materials...</p>
            </div>
          ) : error ? (
            <div className="p-6 text-center bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs">
              <i className="bi bi-shield-x text-2xl text-red-500 block mb-1"></i>
              {error}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center bg-gray-50 border border-gray-200 rounded-xl text-gray-500">
              <i className="bi bi-journal-check text-3xl mb-2 inline-block text-gray-400"></i>
              <p className="text-sm font-semibold text-gray-700">No study materials found</p>
              <p className="text-xs mt-1 text-gray-500">
                {activeFilter === "all"
                  ? "Study resources for this course have not been uploaded by the academy yet."
                  : `No ${activeFilter} resources have been added to this course.`}
              </p>
            </div>
          ) : (
            filtered.map((mat) => (
              <div
                key={mat.id}
                className="p-4 bg-white border border-gray-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-emerald-300 hover:shadow-sm transition"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-gray-100 flex items-center justify-center text-xl shrink-0 mt-0.5">
                    {mat.material_type === "document" && <i className="bi bi-file-earmark-pdf-fill text-red-500"></i>}
                    {mat.material_type === "archive" && <i className="bi bi-file-earmark-zip-fill text-amber-500"></i>}
                    {mat.material_type === "video" && <i className="bi bi-camera-video-fill text-blue-500"></i>}
                    {mat.material_type === "youtube" && <i className="bi bi-youtube text-rose-500"></i>}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-gray-900 truncate">
                        {mat.title}
                      </h4>
                      {getTypeBadge(mat.material_type)}
                    </div>
                    {mat.description && (
                      <p className="text-xs text-gray-600 line-clamp-2">
                        {mat.description}
                      </p>
                    )}
                    <div className="flex items-center gap-3 text-sm text-gray-400">
                      {mat.file_size_formatted && (
                        <span><i className="bi bi-hdd mr-1"></i>{mat.file_size_formatted}</span>
                      )}
                      {mat.file_name && (
                        <span className="truncate max-w-xs"><i className="bi bi-paperclip mr-0.5"></i>{mat.file_name}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {(mat.material_type === "video" || mat.material_type === "youtube") && (
                    <button
                      onClick={() => setPlayingVideo(mat)}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <i className="bi bi-play-fill text-sm"></i>
                      Watch Video
                    </button>
                  )}

                  {mat.material_type === "document" && mat.download_url && (
                    <>
                      <a
                        href={mat.download_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
                      >
                        <i className="bi bi-eye text-sm"></i>
                        View PDF
                      </a>
                      <a
                        href={`${mat.download_url}?download=1`}
                        className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
                      >
                        <i className="bi bi-download text-sm"></i>
                        Download
                      </a>
                    </>
                  )}

                  {mat.material_type === "archive" && mat.download_url && (
                    <a
                      href={`${mat.download_url}?download=1`}
                      className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
                    >
                      <i className="bi bi-download text-sm"></i>
                      Download ZIP
                    </a>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-100 pt-3 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
