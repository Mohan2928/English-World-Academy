import React, { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAdminStats } from "../../hooks/queries";

const REQUIRED_STAT_KEYS = [
  "total_students",
  "total_courses",
  "active_courses",
  "total_enrollments",
  "pending_enrollments",
  "approved_enrollments",
  "total_enquiries",
  "demo_enquiries",
  "general_enquiries",
  "pending_enquiries",
  "pending_reviews",
  "total_gallery_images",
];

function hasValidDashboardData(data) {
  if (!data || typeof data !== "object" || !data.stats || typeof data.stats !== "object") {
    return false;
  }

  return (
    REQUIRED_STAT_KEYS.every((key) => Number.isFinite(data.stats[key])) &&
    Array.isArray(data.recent_enrollments) &&
    Array.isArray(data.recent_enquiries)
  );
}

export default function AdminDashboard({ onNavigateTab }) {
  const navigate = useNavigate();
  const { data, isLoading: loading, error: queryError, refetch: fetchStats } = useAdminStats();
  const isValidData = hasValidDashboardData(data);
  const error =
    queryError?.message ||
    (data && !isValidData ? "Dashboard data is incomplete. Please refresh and try again." : "");

  const goToTab = useCallback(
    (tab) => {
      if (typeof onNavigateTab === "function") {
        onNavigateTab(tab);
        return;
      }
      const routes = {
        dashboard: "/admin-portal",
        students: "/admin-portal/students",
        enrollments: "/admin-portal/enrollments",
        courses: "/admin-portal/courses",
        enquiries: "/admin-portal/enquiries",
        reviews: "/admin-portal/reviews",
        gallery: "/admin-portal/gallery",
      };
      if (routes[tab]) navigate(routes[tab]);
    },
    [navigate, onNavigateTab]
  );

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center">
        <svg className="animate-spin h-10 w-10 text-amber-500 mb-4" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" strokeWidth="4" stroke="currentColor" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
        </svg>
        <p className="text-gray-400 font-medium text-sm">Aggregating Database Statistics...</p>
      </div>
    );
  }

  if (error || !data || !isValidData) {
    return (
      <div className="p-6 bg-red-950/40 border border-red-800 rounded-2xl text-center">
        <i className="bi bi-exclamation-triangle text-3xl text-red-400 mb-2 block"></i>
        <p className="text-red-200 font-semibold mb-2">{error || "Failed to load dashboard metrics."}</p>
        <button
          onClick={fetchStats}
          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold transition cursor-pointer"
        >
          Retry Fetching
        </button>
      </div>
    );
  }

  const { stats, recent_enrollments, recent_enquiries } = data;

  const statCards = [
    {
      title: "Registered Students",
      value: stats.total_students,
      icon: "bi-people-fill",
      color: "from-blue-600 to-indigo-700",
      textColor: "text-blue-400",
      bgColor: "bg-blue-500/10",
      targetTab: "students",
    },
    {
      title: "Total Courses",
      value: stats.total_courses,
      badge: `${stats.active_courses} Active`,
      icon: "bi-journal-bookmark-fill",
      color: "from-emerald-600 to-teal-700",
      textColor: "text-emerald-400",
      bgColor: "bg-emerald-500/10",
      targetTab: "courses",
    },
    {
      title: "Course Enrollments",
      value: stats.total_enrollments,
      badge: `${stats.approved_enrollments} Approved`,
      icon: "bi-check2-circle",
      color: "from-purple-600 to-violet-700",
      textColor: "text-purple-400",
      bgColor: "bg-purple-500/10",
      targetTab: "enrollments",
    },
    {
      title: "Pending Enrollments",
      value: stats.pending_enrollments,
      badge: stats.pending_enrollments > 0 ? "Action Required" : "All Clear",
      badgeColor: stats.pending_enrollments > 0 ? "bg-amber-500/20 text-amber-400" : "bg-gray-700 text-gray-300",
      icon: "bi-hourglass-split",
      color: "from-amber-600 to-orange-700",
      textColor: "text-amber-400",
      bgColor: "bg-amber-500/10",
      targetTab: "enrollments",
    },
    {
      title: "Total Enquiries",
      value: stats.total_enquiries,
      icon: "bi-envelope-paper-fill",
      color: "from-sky-600 to-cyan-700",
      textColor: "text-sky-400",
      bgColor: "bg-sky-500/10",
      targetTab: "enquiries",
    },
    {
      title: "Free Demo Requests",
      value: stats.demo_enquiries ?? 0,
      badge: "Demo Bookings",
      badgeColor: "bg-sky-500/20 text-sky-300",
      icon: "bi-calendar-check-fill",
      color: "from-cyan-600 to-blue-700",
      textColor: "text-cyan-400",
      bgColor: "bg-cyan-500/10",
      targetTab: "enquiries",
    },
    {
      title: "General Enquiries",
      value: stats.general_enquiries ?? 0,
      badge: "Contact Form",
      badgeColor: "bg-indigo-500/20 text-indigo-300",
      icon: "bi-chat-dots-fill",
      color: "from-indigo-600 to-blue-800",
      textColor: "text-indigo-400",
      bgColor: "bg-indigo-500/10",
      targetTab: "enquiries",
    },
    {
      title: "Pending Follow-ups",
      value: stats.pending_enquiries ?? 0,
      badge: (stats.pending_enquiries ?? 0) > 0 ? "Action Required" : "All Clear",
      badgeColor: (stats.pending_enquiries ?? 0) > 0 ? "bg-amber-500/20 text-amber-400" : "bg-gray-700 text-gray-300",
      icon: "bi-exclamation-circle-fill",
      color: "from-amber-600 to-yellow-700",
      textColor: "text-amber-400",
      bgColor: "bg-amber-500/10",
      targetTab: "enquiries",
    },
    {
      title: "Pending Reviews",
      value: stats.pending_reviews,
      badge: stats.pending_reviews > 0 ? "Need Moderation" : "Up to date",
      badgeColor: stats.pending_reviews > 0 ? "bg-rose-500/20 text-rose-400" : "bg-gray-700 text-gray-300",
      icon: "bi-star-half",
      color: "from-rose-600 to-pink-700",
      textColor: "text-rose-400",
      bgColor: "bg-rose-500/10",
      targetTab: "reviews",
    },
    {
      title: "Gallery Images",
      value: stats.total_gallery_images,
      icon: "bi-images",
      color: "from-slate-600 to-zinc-700",
      textColor: "text-zinc-400",
      bgColor: "bg-zinc-500/10",
      targetTab: "gallery",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-gray-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Dashboard Statistics
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Real-time database metrics for English World Academy, Dharwad
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchStats}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-semibold rounded-lg border border-gray-700 transition cursor-pointer"
          >
            <i className="bi bi-arrow-clockwise"></i> Refresh Stats
          </button>
        </div>
      </div>

      {/* Grid of Database Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {statCards.map((card) => (
          <button
            type="button"
            key={card.title}
            onClick={() => goToTab && goToTab(card.targetTab)}
            className="w-full text-left bg-gray-800/90 border border-gray-700 hover:border-gray-600 rounded-xl p-5 shadow-lg hover:shadow-xl transition cursor-pointer flex flex-col justify-between group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900"
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  {card.title}
                </span>
                <div className={`w-9 h-9 rounded-lg ${card.bgColor} ${card.textColor} flex items-center justify-center text-lg`}>
                  <i className={`bi ${card.icon}`}></i>
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-white">{card.value}</span>
                {card.badge && (
                  <span className={`text-xs px-2 py-0.5 rounded font-semibold ${card.badgeColor || "bg-gray-700/80 text-gray-300"}`}>
                    {card.badge}
                  </span>
                )}
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-gray-700/60 flex items-center justify-between text-xs text-gray-400 group-hover:text-amber-400 transition">
              <span>View Records</span>
              <i className="bi bi-arrow-right"></i>
            </div>
          </button>
        ))}
      </div>

      {/* Recent Activities Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent Enrollments */}
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 shadow-md">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <i className="bi bi-clock-history text-amber-400 text-lg"></i>
              <h2 className="text-base font-bold text-white">Recent Course Enrollments</h2>
            </div>
            <button
              onClick={() => goToTab("enrollments")}
              className="text-xs font-semibold text-amber-400 hover:underline cursor-pointer"
            >
              Manage All →
            </button>
          </div>

          {recent_enrollments.length === 0 ? (
            <p className="py-8 text-center text-gray-500 text-sm">No enrollment activity recorded yet.</p>
          ) : (
            <div className="divide-y divide-gray-700/80">
              {recent_enrollments.map((enr) => (
                <div key={enr.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-semibold text-white">{enr.student__full_name || "Student"}</p>
                    <p className="text-xs text-gray-400">
                      {enr.course__name} • {new Date(enr.enrolled_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div>
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${
                        enr.status === "approved"
                          ? "bg-green-500/20 text-green-400"
                          : enr.status === "pending"
                          ? "bg-amber-500/20 text-amber-400"
                          : "bg-red-500/20 text-red-400"
                      }`}
                    >
                      {enr.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Enquiries & Demo Requests */}
        <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 shadow-md">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <i className="bi bi-chat-left-text-fill text-sky-400 text-lg"></i>
              <h2 className="text-base font-bold text-white">Recent Enquiries & Demo Requests</h2>
            </div>
            <button
              onClick={() => goToTab("enquiries")}
              className="text-xs font-semibold text-sky-400 hover:underline cursor-pointer"
            >
              View Inbox →
            </button>
          </div>

          {recent_enquiries.length === 0 ? (
            <p className="py-8 text-center text-gray-500 text-sm">No incoming enquiries recorded yet.</p>
          ) : (
            <div className="divide-y divide-gray-700/80">
              {recent_enquiries.map((enq) => {
                const isDemo = enq.message?.includes("[FREE DEMO") || enq.message?.includes("[Free Demo");
                return (
                  <div key={enq.id} className="py-3 text-sm">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{enq.full_name}</span>
                        {isDemo && (
                          <span className="px-1.5 py-0.5 rounded text-sm font-bold bg-sky-500/20 text-sky-400 uppercase">
                            Demo Request
                          </span>
                        )}
                        <span className={`px-1.5 py-0.5 rounded text-sm font-bold uppercase ${
                          enq.status === "resolved"
                            ? "bg-emerald-500/20 text-emerald-400"
                            : enq.status === "in_progress"
                            ? "bg-blue-500/20 text-blue-400"
                            : enq.status === "archived"
                            ? "bg-gray-700 text-gray-400"
                            : "bg-amber-500/20 text-amber-400"
                        }`}>
                          {enq.status || "new"}
                        </span>
                      </div>
                      <span className="text-xs text-gray-500">
                        {new Date(enq.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 line-clamp-1 truncate">{enq.message}</p>
                    <p className="text-sm text-gray-500 mt-1">
                      📞 {enq.phone} • ✉️ {enq.email}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
