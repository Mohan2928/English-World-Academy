import React, { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import SectionErrorBoundary from "../ui/SectionErrorBoundary";
import { useAdminAuth } from "../../context/AdminAuthContext";

export default function AdminLayout() {
  const { admin, logout } = useAdminAuth();
  const navigate = useNavigate();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/admin-portal/login", { replace: true });
  };

  const navItems = [
    { to: "/admin-portal", label: "Dashboard Stats", icon: "bi-speedometer2", end: true },
    { to: "/admin-portal/students", label: "Student Management", icon: "bi-people-fill" },
    { to: "/admin-portal/enrollments", label: "Course Enrollments", icon: "bi-check2-circle" },
    { to: "/admin-portal/courses", label: "Course Management", icon: "bi-journal-bookmark-fill" },
    { to: "/admin-portal/enquiries", label: "Contact & Demo Requests", icon: "bi-envelope-paper-fill" },
    { to: "/admin-portal/reviews", label: "Review Moderation", icon: "bi-star-fill" },
    { to: "/admin-portal/gallery", label: "Gallery Management", icon: "bi-images" },
    { to: "/admin-portal/cms", label: "Content (CMS)", icon: "bi-layout-text-window-reverse" },
    { to: "/admin-portal/learning", label: "Learning Content", icon: "bi-mortarboard-fill" },
    { to: "/admin-portal/reports", label: "Reports & Analytics", icon: "bi-bar-chart-line-fill" },
  ];

  return (
    <div className="admin-scale min-h-screen bg-gray-900 text-gray-100 flex flex-col">
      <header className="bg-blue-900 border-b border-blue-800 sticky top-0 z-40 shadow-sm">
        <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
              className="lg:hidden p-2 text-blue-200 hover:text-white hover:bg-blue-800 rounded-lg focus:outline-none cursor-pointer"
              aria-label="Toggle Navigation"
            >
              <i className={`bi ${mobileSidebarOpen ? "bi-x-lg" : "bi-list"} text-xl`}></i>
            </button>

            <Link to="/admin-portal" className="flex items-center gap-2">
              <img
                src="/images/logo.png"
                alt="English World Academy Logo"
                className="h-9 w-auto bg-white rounded p-1"
              />
              <span className="font-bold text-lg text-white tracking-tight hidden sm:inline-block">
                EWA Management Portal
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              to="/"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-100 hover:text-white bg-blue-800/80 hover:bg-blue-800 border border-blue-700/60 rounded-lg transition"
            >
              <i className="bi bi-box-arrow-up-right"></i> View Public Site
            </Link>

            <div className="flex items-center gap-2.5 pl-3 border-l border-blue-800">
              <div className="w-8 h-8 rounded-full bg-amber-500 text-gray-900 font-bold text-xs flex items-center justify-center">
                {admin?.username ? admin.username[0].toUpperCase() : "A"}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-bold text-white leading-tight">{admin?.username}</p>
                <p className="text-sm text-amber-400 leading-tight">
                  {admin?.is_superuser ? "Superuser" : "Staff Admin"}
                </p>
              </div>
              <button
                onClick={handleLogout}
                title="Sign Out"
                className="p-1.5 text-blue-200 hover:text-red-300 hover:bg-blue-800 rounded-lg transition cursor-pointer ml-1"
              >
                <i className="bi bi-box-arrow-right text-base"></i>
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {mobileSidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/60 lg:hidden"
            onClick={() => setMobileSidebarOpen(false)}
          ></div>
        )}

        <aside
          className={`fixed lg:static inset-y-16 left-0 z-30 w-64 bg-gray-800/95 lg:bg-gray-800 border-r border-gray-700 flex flex-col justify-between transition-transform duration-200 ease-in-out ${
            mobileSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          }`}
        >
          <div className="p-4 space-y-1">
            <p className="px-3 py-2 text-sm font-bold uppercase tracking-wider text-gray-400">
              Navigation
            </p>
            {navItems.map((item) => {
              if (item.placeholder) {
                return (
                  <div
                    key={item.to}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium text-gray-500 cursor-not-allowed"
                    title={`Scheduled for ${item.module}`}
                  >
                    <div className="flex items-center gap-2.5">
                      <i className={`bi ${item.icon} text-base`}></i>
                      <span>{item.label}</span>
                    </div>
                    <span className="text-sm px-1.5 py-0.5 rounded bg-gray-700 text-gray-400">
                      {item.module}
                    </span>
                  </div>
                );
              }
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileSidebarOpen(false)}
                  className={({ isActive }) =>
                    `w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                      isActive
                        ? "bg-amber-500 text-gray-950 font-bold shadow-md"
                        : "text-gray-300 hover:text-white hover:bg-gray-700/60"
                    }`
                  }
                >
                  <div className="flex items-center gap-2.5">
                    <i className={`bi ${item.icon} text-base`}></i>
                    <span>{item.label}</span>
                  </div>
                </NavLink>
              );
            })}
          </div>

          <div className="p-4 border-t border-gray-700 text-xs text-gray-400 space-y-1">
            <p className="font-semibold text-gray-300">English World Academy</p>
            <p className="text-sm">Dharwad, Karnataka</p>
            <p className="text-sm text-gray-500 pt-1">Phase 4 Management Engine</p>
          </div>
        </aside>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <SectionErrorBoundary title="This admin page">
            <Outlet />
          </SectionErrorBoundary>
        </main>
      </div>
    </div>
  );
}
