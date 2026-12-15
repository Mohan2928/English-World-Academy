import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { apiGet, apiPost } from "../../services/apiClient";
import CourseMaterialsModal from "../student/CourseMaterialsModal";
import OnlineLearningHub from "../student/OnlineLearningHub";

const DATE_OPTIONS = { year: "numeric", month: "short", day: "numeric" };

function formatDate(dateString) {
  if (!dateString) return "â€”";
  try {
    return new Date(dateString).toLocaleDateString(undefined, DATE_OPTIONS);
  } catch {
    return "â€”";
  }
}

function formatDateTime(dateString) {
  if (!dateString) return "â€”";
  try {
    return new Date(dateString).toLocaleString(undefined, DATE_OPTIONS);
  } catch {
    return "â€”";
  }
}

function formatStudentId(id) {
  return `EWA-${String(id).padStart(3, "0")}`;
}

function StatCard({ icon, iconBg, iconColor, label, value, loading = false }) {
  return (
    <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-200 flex items-center gap-4 min-h-[110px] h-full">
      <div className={`w-11 h-11 ${iconBg} ${iconColor} rounded-xl flex items-center justify-center flex-shrink-0`}>
        <i className={`bi ${icon} text-xl`}></i>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-gray-500 truncate">{label}</p>
        {loading ? (
          <div className="h-8 w-24 bg-gray-100 rounded animate-pulse mt-1"></div>
        ) : (
          <p className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-0.5">{value}</p>
        )}
      </div>
    </div>
  );
}

function MiniStatCard({ icon, iconColor, bg, label, value }) {
  return (
    <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex items-center gap-3 h-full">
      <div className={`w-9 h-9 rounded-xl ${bg} ${iconColor} flex items-center justify-center flex-shrink-0`}>
        <i className={`bi ${icon} text-lg`}></i>
      </div>
      <div>
        <p className="text-xs font-medium text-gray-500">{label}</p>
        <p className="text-xl font-extrabold text-gray-900 mt-0.5">{value}</p>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { student, loading: authLoading, logout, updateProfile, acceptTerms } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("overview");
  const [enrollments, setEnrollments] = useState([]);
  const [availableCourses, setAvailableCourses] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [overviewError, setOverviewError] = useState(null);

  // Learning Progress State (for Overview tab)
  const [learningProgress, setLearningProgress] = useState(null);
  const [loadingProgress, setLoadingProgress] = useState(false);

  // Terms Acceptance Gatekeeper State
  const [termsChecked, setTermsChecked] = useState(false);
  const [acceptingTerms, setAcceptingTerms] = useState(false);
  const [termsError, setTermsError] = useState("");

  // Profile Edit State
  const [profileForm, setProfileForm] = useState({ full_name: "", phone: "" });
  const [profileUpdating, setProfileUpdating] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState({ text: "", isError: false });

  // Enroll Modal State
  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [enrolling, setEnrolling] = useState(false);
  const [enrollFeedback, setEnrollFeedback] = useState({ text: "", isError: false });
  const [viewingMaterialsCourse, setViewingMaterialsCourse] = useState(null);

  // Refs for tab focus management
  const tabRefs = useRef([]);

  // Sync profile form when student loads
  useEffect(() => {
    if (student) {
      setProfileForm({
        full_name: student.full_name || "",
        phone: student.phone || "",
      });
    }
  }, [student]);

  // Fetch Enrollments & Courses
  const loadDashboardData = useCallback(async () => {
    setLoadingData(true);
    setErrorMsg("");
    try {
      const [enrollData, courseData] = await Promise.all([
        apiGet("/api/students/enrollments/"),
        apiGet("/api/courses/"),
      ]);
      setEnrollments(Array.isArray(enrollData) ? enrollData : []);
      setAvailableCourses(Array.isArray(courseData) ? courseData : []);
    } catch {
      setErrorMsg("Failed to load dashboard records. Please check your connection.");
    } finally {
      setLoadingData(false);
    }
  }, []);

  // Fetch Learning Progress (for Overview tab)
  const loadLearningProgress = useCallback(async () => {
    if (activeTab !== "overview") return;
    setLoadingProgress(true);
    setOverviewError(null);
    try {
      const data = await apiGet("/api/learning/progress/");
      setLearningProgress(data);
    } catch {
      setOverviewError("Unable to load learning progress. Enrollment stats are still available.");
    } finally {
      setLoadingProgress(false);
    }
  }, [activeTab]);

  useEffect(() => {
    if (!authLoading && !student) {
      navigate("/login", { replace: true });
      return;
    }
    if (student?.must_change_password) {
      navigate("/change-password", { replace: true });
      return;
    }
    if (student?.must_agree_to_terms || student?.agreed_to_terms === false) {
      setLoadingData(false);
      return;
    }
    if (student) {
      loadDashboardData();
      loadLearningProgress();
    }
  }, [student, authLoading, navigate, loadDashboardData, loadLearningProgress]);

  // Refresh dashboard data when returning to Overview tab
  useEffect(() => {
    if (activeTab === "overview" && student) {
      loadLearningProgress();
    }
  }, [activeTab, student, loadLearningProgress]);

  const handleAcceptTerms = async () => {
    if (!termsChecked) {
      setTermsError("Please check the box to agree to the Terms & Conditions and Privacy Policy.");
      return;
    }
    setAcceptingTerms(true);
    setTermsError("");
    try {
      await acceptTerms();
      loadDashboardData();
    } catch (err) {
      setTermsError(err.message || "Failed to record your agreement. Please try again.");
    } finally {
      setAcceptingTerms(false);
    }
  };

  // Handle Logout
  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  // Handle Profile Update
  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileUpdating(true);
    setProfileFeedback({ text: "", isError: false });

    try {
      await updateProfile(profileForm);
      setProfileFeedback({ text: "Profile updated successfully!", isError: false });
    } catch (err) {
      setProfileFeedback({ text: err.message || "Failed to update profile.", isError: true });
    } finally {
      setProfileUpdating(false);
    }
  };

  // Handle Course Enrollment Request
  const handleEnrollSubmit = async (e) => {
    e.preventDefault();
    if (!selectedCourseId) return;

    setEnrolling(true);
    setEnrollFeedback({ text: "", isError: false });

    try {
      const data = await apiPost(`/api/courses/${selectedCourseId}/enroll/`, {
        course: Number(selectedCourseId),
      });

      setEnrollFeedback({
        text: data.detail || "Enrollment request submitted successfully!",
        isError: false,
      });
      loadDashboardData();
      loadLearningProgress();
      setTimeout(() => {
        setEnrollModalOpen(false);
        setEnrollFeedback({ text: "", isError: false });
      }, 1500);
    } catch (err) {
      setEnrollFeedback({ text: err.message || "Enrollment failed.", isError: true });
    } finally {
      setEnrolling(false);
    }
  };

  if (authLoading || (!student && loadingData)) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center">
        <svg className="animate-spin h-10 w-10 text-blue-600 mb-4" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" strokeWidth="4" stroke="currentColor" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
        </svg>
        <p className="text-gray-600 font-medium">Loading Student Portal...</p>
      </div>
    );
  }

  if (!student) return null;

  const studentDisplayId = formatStudentId(student.id);
  const approvedCount = enrollments.filter((e) => e.status === "approved").length;
  const pendingCount = enrollments.filter((e) => e.status === "pending").length;
  const hasAvailableCourses = availableCourses.length > 0;

  const tabs = [
    { id: "overview", label: "Overview", icon: "bi-speedometer2" },
    { id: "courses", label: `My Courses (${enrollments.length})`, icon: "bi-journal-bookmark-fill" },
    { id: "history", label: "Enrollment History", icon: "bi-clock-history" },
    { id: "profile", label: "Student Profile", icon: "bi-person-circle" },
    { id: "learning", label: "English Practice & Learning", icon: "bi-mortarboard-fill" },
  ];

  // Right column content for Overview tab
  const whatsappUrl = `https://wa.me/919606612772?text=${encodeURIComponent(
    `Hello English World Academy, I am enrolled student ${student.full_name} (ID ${studentDisplayId}) and have a question.`
  )}`;

  const renderRightColumn = () => {
    if (learningProgress && !loadingProgress && learningProgress.recent_activities && learningProgress.recent_activities.length > 0) {
      return (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden h-full flex flex-col">
          <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <i className="bi bi-clock-history text-blue-600"></i> Recent Activity
            </h2>
            <button
              onClick={() => setActiveTab("learning")}
              className="text-sm font-semibold text-blue-600 hover:underline self-start sm:self-auto"
            >
              View All â†’
            </button>
          </div>
          <div className="divide-y divide-gray-100 max-h-96 overflow-y-auto flex-1">
            {learningProgress.recent_activities.slice(0, 5).map((activity, idx) => (
              <div key={idx} className="p-3 flex items-center gap-3 hover:bg-gray-50/50 transition min-h-[72px]">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                  <i className={`bi ${
                    activity.activity_type === "grammar" ? "bi-book" :
                    activity.activity_type === "vocabulary" ? "bi-translate" :
                    activity.activity_type === "reading" ? "bi-file-text" :
                    activity.activity_type === "listening" ? "bi-headphones" :
                    "bi-patch-check"
                  } text-sm`}></i>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 truncate">{activity.activity_title || "Learning Activity"}</p>
                  <p className="text-xs text-gray-500 flex items-center gap-1.5 mt-0.5">
                    {activity.activity_type && (
                      <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600 capitalize">{activity.activity_type}</span>
                    )}
                    {activity.completed_at && <span>â€¢ {formatDate(activity.completed_at)}</span>}
                  </p>
                </div>
                {activity.marks_earned !== undefined && (
                  <span className="text-sm font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded flex-shrink-0">{activity.marks_earned} marks</span>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-4 h-full">
        <h2 className="text-lg font-bold text-gray-900 mb-3">Academy Assistance</h2>
        <p className="text-sm text-gray-600 mb-3">
          Need help with course timings, classroom location, or study materials?
        </p>
        <div className="space-y-2 text-sm text-gray-700 mb-4">
          <p className="flex items-start gap-2">
            <i className="bi bi-geo-alt text-blue-600 mt-0.5"></i>
            <span>#66 Srinivas Nilaya, Jay Nagar, Dharwad</span>
          </p>
          <p className="flex items-center gap-2">
            <i className="bi bi-clock text-blue-600"></i>
            <span>Mon - Sat: 9:00 AM - 7:00 PM</span>
          </p>
          <p className="flex items-center gap-2">
            <i className="bi bi-telephone text-blue-600"></i>
            <a href="tel:+919606612772" className="text-blue-600 hover:underline">
              +91 96066 12772
            </a>
          </p>
        </div>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full flex items-center justify-center gap-2 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-medium text-sm transition"
        >
          <i className="bi bi-whatsapp"></i> Chat with Counselor
        </a>
      </div>
    );
  };

  return (
    <div className="bg-gray-50 min-h-screen pb-16">
      {/* Top Banner */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-blue-600 text-white font-bold text-lg flex items-center justify-center shadow-md">
                {student.full_name
                  ? student.full_name
                      .split(" ")
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join("")
                      .toUpperCase()
                  : "ST"}
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
                  Welcome, {student.full_name}
                </h1>
                <p className="text-sm text-gray-500">
                  Student ID {studentDisplayId} â€¢ {student.email}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <button
                type="button"
                disabled={!hasAvailableCourses}
                onClick={() => {
                  setSelectedCourseId(availableCourses[0]?.id || "");
                  setEnrollModalOpen(true);
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-white font-semibold text-sm rounded-lg shadow-sm transition cursor-pointer ${
                  hasAvailableCourses
                    ? "bg-blue-600 hover:bg-blue-700"
                    : "bg-gray-300 cursor-not-allowed"
                }`}
              >
                <i className="bi bi-plus-circle"></i> Enroll In Course
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-red-50 text-red-600 border border-gray-300 hover:border-red-300 font-semibold text-sm rounded-lg shadow-sm transition cursor-pointer"
              >
                <i className="bi bi-box-arrow-right"></i> Sign Out
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav aria-label="Dashboard sections" className="mt-4">
            <div className="flex gap-1 sm:gap-4 overflow-x-auto pb-2 scrollbar-hide" role="tablist">
              {tabs.map((tab, index) => (
                <button
                  ref={(el) => (tabRefs.current[index] = el)}
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={activeTab === tab.id}
                  aria-controls={`panel-${tab.id}`}
                  tabIndex={activeTab === tab.id ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight") {
                      e.preventDefault();
                      const nextIndex = (index + 1) % tabs.length;
                      tabRefs.current[nextIndex]?.focus();
                      setActiveTab(tabs[nextIndex].id);
                    } else if (e.key === "ArrowLeft") {
                      e.preventDefault();
                      const prevIndex = (index - 1 + tabs.length) % tabs.length;
                      tabRefs.current[prevIndex]?.focus();
                      setActiveTab(tabs[prevIndex].id);
                    } else if (e.key === "Home") {
                      e.preventDefault();
                      tabRefs.current[0]?.focus();
                      setActiveTab(tabs[0].id);
                    } else if (e.key === "End") {
                      e.preventDefault();
                      tabRefs.current[tabs.length - 1]?.focus();
                      setActiveTab(tabs[tabs.length - 1].id);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg font-semibold text-sm whitespace-nowrap transition-all duration-200 cursor-pointer ${
                    activeTab === tab.id
                      ? "bg-blue-50 text-blue-700 border-b-2 border-blue-600"
                      : "text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <i className={`bi ${tab.icon} text-base`}></i>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
            {/* Mobile scroll hint */}
            <div className="lg:hidden mt-1.5 px-1 text-xs text-gray-400 flex items-center justify-center gap-1">
              <i className="bi bi-chevron-double-left"></i>
              <span>Swipe for more tabs</span>
              <i className="bi bi-chevron-double-right"></i>
            </div>
          </nav>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-5">
        {errorMsg && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center justify-between gap-3">
            <span>{errorMsg}</span>
            <button onClick={loadDashboardData} className="underline text-sm font-semibold whitespace-nowrap flex-shrink-0">
              Retry
            </button>
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        <div
          id="panel-overview"
          role="tabpanel"
          aria-labelledby="tab-overview"
          hidden={activeTab !== "overview"}
          className="space-y-5"
        >
          {/* Overview error banner (partial failure) */}
          {overviewError && (
            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-sm flex items-center justify-between gap-3">
              <span>{overviewError}</span>
              <button onClick={loadLearningProgress} className="underline text-sm font-semibold whitespace-nowrap flex-shrink-0">
                Retry Progress
              </button>
            </div>
          )}

          {/* Stats Row - 4 cards with equal height */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              icon="bi-collection-fill"
              iconBg="bg-blue-50"
              iconColor="text-blue-600"
              label="Total Enrollments"
              value={enrollments.length}
            />
            <StatCard
              icon="bi-check-circle-fill"
              iconBg="bg-emerald-50"
              iconColor="text-emerald-600"
              label="Active / Approved"
              value={approvedCount}
            />
            <StatCard
              icon="bi-hourglass-split"
              iconBg="bg-amber-50"
              iconColor="text-amber-600"
              label="Pending Review"
              value={pendingCount}
            />
            <StatCard
              icon="bi-graph-up-arrow"
              iconBg="bg-purple-50"
              iconColor="text-purple-600"
              label="Activities Completed"
              value={learningProgress?.stats?.grammar_completed
                + learningProgress?.stats?.vocabulary_completed
                + learningProgress?.stats?.reading_completed
                + learningProgress?.stats?.listening_completed || 0}
              loading={loadingProgress}
            />
          </div>

          {/* Learning Progress Summary */}
          {learningProgress && !loadingProgress && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MiniStatCard
                icon="bi-book"
                iconColor="text-blue-600"
                bg="bg-blue-50"
                label="Grammar"
                value={learningProgress.stats?.grammar_completed || 0}
              />
              <MiniStatCard
                icon="bi-translate"
                iconColor="text-emerald-600"
                bg="bg-emerald-50"
                label="Vocabulary"
                value={learningProgress.stats?.vocabulary_completed || 0}
              />
              <MiniStatCard
                icon="bi-file-text"
                iconColor="text-amber-600"
                bg="bg-amber-50"
                label="Reading"
                value={learningProgress.stats?.reading_completed || 0}
              />
              <MiniStatCard
                icon="bi-headphones"
                iconColor="text-purple-600"
                bg="bg-purple-50"
                label="Listening"
                value={learningProgress.stats?.listening_completed || 0}
              />
            </div>
          )}

          {/* Quiz Progress Summary */}
          {learningProgress && !loadingProgress && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex items-center gap-4 h-full">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center flex-shrink-0">
                  <i className="bi bi-patch-check text-xl"></i>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Quiz Attempts</p>
                  <p className="text-2xl font-extrabold text-gray-900">{learningProgress.stats?.total_quiz_attempts || 0}</p>
                </div>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex items-center gap-4 h-full">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0">
                  <i className="bi bi-trophy text-xl"></i>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Quizzes Passed</p>
                  <p className="text-2xl font-extrabold text-gray-900">{learningProgress.stats?.quizzes_passed || 0}</p>
                </div>
              </div>
            </div>
          )}

          {/* Quick Actions & Recent */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Left 2 Cols: Enrolled Courses Highlights */}
            <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <h2 className="text-lg font-bold text-gray-900">Enrolled Courses</h2>
                <button
                  onClick={() => setActiveTab("courses")}
                  className="text-sm font-semibold text-blue-600 hover:underline self-start sm:self-auto"
                >
                  View All â†’
                </button>
              </div>

              {loadingData ? (
                <div className="p-6 text-center text-gray-500">
                  <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                  <p className="text-sm font-medium">Loading courses...</p>
                </div>
              ) : enrollments.length === 0 ? (
                <div className="p-6 text-center bg-gray-50 rounded-xl border border-dashed border-gray-200 m-4">
                  <i className="bi bi-journal-x text-4xl text-gray-400 mb-2 block"></i>
                  <p className="text-gray-600 font-medium mb-1">No course enrollments yet.</p>
                  <p className="text-sm text-gray-500 mb-3">
                    Enroll in Spoken English or Exam Preparation to begin your journey.
                  </p>
                  <button
                    disabled={!hasAvailableCourses}
                    onClick={() => {
                      setSelectedCourseId(availableCourses[0]?.id || "");
                      setEnrollModalOpen(true);
                    }}
                    className={`px-4 py-2 text-white rounded-lg text-sm font-semibold transition ${
                      hasAvailableCourses ? "bg-blue-600 hover:bg-blue-700" : "bg-gray-300 cursor-not-allowed"
                    }`}
                  >
                    Browse & Enroll Now
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {enrollments.slice(0, 3).map((item) => (
                    <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-h-[90px]">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-gray-900 truncate">{item.course_name}</h3>
                        <p className="text-sm text-gray-500 mt-0.5">
                          {item.course_category} â€¢ Enrolled {formatDate(item.enrolled_at)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-sm font-semibold ${
                            item.status === "approved"
                              ? "bg-green-100 text-green-800"
                              : item.status === "pending"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {item.status === "approved" ? "Approved" : item.status === "pending" ? "Pending" : "Rejected"}
                        </span>
                        {item.status === "approved" && (
                          <button
                            onClick={() => setViewingMaterialsCourse({ id: item.course, name: item.course_name })}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-lg shadow-sm transition cursor-pointer"
                          >
                            <i className="bi bi-folder2-open text-xs"></i> Materials
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {enrollments.length > 3 && (
                    <div className="p-3 bg-blue-50 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <span className="text-sm text-gray-600">
                        + {enrollments.length - 3} more {enrollments.length - 3 === 1 ? "course" : "courses"}
                      </span>
                      <button
                        onClick={() => setActiveTab("courses")}
                        className="text-sm font-semibold text-blue-600 hover:underline"
                      >
                        View All
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Col: Recent Learning Activity */}
            {renderRightColumn()}
        </div>
              </div>

        {/* TAB 2: MY COURSES */}
        <div
          id="panel-courses"
          role="tabpanel"
          aria-labelledby="tab-courses"
          hidden={activeTab !== "courses"}
        >
          <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-gray-200">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Enrolled Courses</h2>
                <p className="text-sm text-gray-500">
                  Track your current learning programs and batch statuses.
                </p>
              </div>
              <button
                type="button"
                disabled={!hasAvailableCourses}
                onClick={() => {
                  setSelectedCourseId(availableCourses[0]?.id || "");
                  setEnrollModalOpen(true);
                }}
                className={`px-4 py-2 text-white font-semibold text-sm rounded-lg transition ${
                  hasAvailableCourses ? "bg-blue-600 hover:bg-blue-700" : "bg-gray-300 cursor-not-allowed"
                }`}
              >
                + Enroll in Another Course
              </button>
            </div>

            {loadingData ? (
              <div className="py-8 text-center text-gray-500">
                <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                <p className="text-sm font-medium">Loading your courses...</p>
              </div>
            ) : enrollments.length === 0 ? (
              <div className="text-center py-10 bg-gray-50 rounded-xl">
                <i className="bi bi-book text-5xl text-gray-300 mb-3 block"></i>
                <h3 className="text-lg font-semibold text-gray-800">No active course enrollments</h3>
                <p className="text-sm text-gray-500 max-w-sm mx-auto mt-1 mb-5">
                  Choose from our Spoken English, Competitive Exams, or Personality Development courses.
                </p>
                <button
                  disabled={!hasAvailableCourses}
                  onClick={() => {
                    setSelectedCourseId(availableCourses[0]?.id || "");
                    setEnrollModalOpen(true);
                  }}
                  className={`px-5 py-2.5 font-semibold rounded-lg text-sm shadow transition ${
                    hasAvailableCourses ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-gray-300 text-gray-500 cursor-not-allowed"
                  }`}
                >
                  Explore & Enroll
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {enrollments.map((item) => (
                  <div
                    key={item.id}
                    className="p-5 border border-gray-200 rounded-xl bg-gray-50/50 hover:bg-white hover:shadow-md transition flex flex-col justify-between min-h-[380px]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-sm font-semibold px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                          {item.category_label || item.course_category || "Course"}
                        </span>
                        <span
                          className={`text-sm font-bold px-2.5 py-0.5 rounded-full ${
                            item.status === "approved"
                              ? "bg-green-100 text-green-800"
                              : item.status === "pending"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {item.status === "approved" ? "Approved" : item.status === "pending" ? "Pending" : "Rejected"}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-gray-900 mb-1">{item.course_name}</h3>
                      <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500 mb-3">
                        {item.course_duration && (
                          <span className="flex items-center gap-1 font-medium text-gray-600">
                            <i className="bi bi-clock"></i> {item.course_duration}
                          </span>
                        )}
                        <span>Enrolled: {formatDate(item.enrolled_at)}</span>
                      </div>

                      {item.course_description && (
                        <p className="text-sm text-gray-600 line-clamp-2 mb-3">
                          {item.course_description}
                        </p>
                      )}

                      {Array.isArray(item.topics) && item.topics.length > 0 && (
                        <div className="mb-4">
                          <p className="text-sm font-bold uppercase tracking-wider text-gray-500 mb-1.5">
                            Curriculum Highlights:
                          </p>
                          <ul className="text-sm text-gray-600 space-y-1">
                            {item.topics.slice(0, 3).map((topic, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <i className="bi bi-check2 text-emerald-600 mt-0.5 shrink-0"></i>
                                <span className="line-clamp-1">{topic}</span>
                              </li>
                            ))}
                            {item.topics.length > 3 && (
                              <li className="text-sm text-gray-400 pl-4 italic">
                                + {item.topics.length - 3} more syllabus topics
                              </li>
                            )}
                          </ul>
                        </div>
                      )}

                      {/* Academy/admin remarks are not displayed to students */}
                    </div>

                    <div className="pt-3 border-t border-gray-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm text-gray-600">
                      <span>Status: {item.status === "approved" ? "Confirmed" : "In Review"}</span>
                      <a
                        href={`https://wa.me/919606612772?text=${encodeURIComponent(
                          `Hi, inquiring about my course "${item.course_name}" (Enrollment #${item.id})`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 font-semibold hover:underline whitespace-nowrap"
                      >
                        Ask Coordinator
                      </a>
                    </div>

                    {item.status === "approved" && (
                      <button
                        onClick={() => setViewingMaterialsCourse({ id: item.course, name: item.course_name })}
                        className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-sm transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm mt-3"
                      >
                        <i className="bi bi-folder2-open"></i>
                        Access Study Materials & Videos
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* TAB 3: ENROLLMENT HISTORY */}
        <div
          id="panel-history"
          role="tabpanel"
          aria-labelledby="tab-history"
          hidden={activeTab !== "history"}
        >
          <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-gray-200">
            <h2 className="text-xl font-bold text-gray-900 mb-1">Enrollment History</h2>
            <p className="text-sm text-gray-500 mb-5">
              Complete chronological audit of your course applications.
            </p>

            {loadingData ? (
              <div className="py-8 text-center text-gray-500">
                <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                <p className="text-sm font-medium">Loading history records...</p>
              </div>
            ) : enrollments.length === 0 ? (
              <div className="py-8 text-center text-gray-500">
                <i className="bi bi-journal-x text-4xl text-gray-300 mb-2 block"></i>
                <p className="text-sm font-medium">No enrollment records found.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold text-gray-700">Ref ID</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-700">Course</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-700">Category</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-700">Enrolled At</th>
                      <th className="px-4 py-3 text-left font-semibold text-gray-700">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {enrollments.map((enr) => (
                      <tr key={enr.id} className="hover:bg-gray-50/50">
                        <td className="px-4 py-3 text-gray-500 font-mono text-sm">#{enr.id}</td>
                        <td className="px-4 py-3 font-semibold text-gray-900">{enr.course_name}</td>
                        <td className="px-4 py-3 text-gray-600">{enr.course_category || "-"}</td>
                        <td className="px-4 py-3 text-gray-600">{formatDateTime(enr.enrolled_at)}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-sm font-bold ${
                              enr.status === "approved"
                                ? "bg-green-100 text-green-800"
                                : enr.status === "pending"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {enr.status === "approved" ? "Approved" : enr.status === "pending" ? "Pending" : "Rejected"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* TAB 4: STUDENT PROFILE */}
        <div
          id="panel-profile"
          role="tabpanel"
          aria-labelledby="tab-profile"
          hidden={activeTab !== "profile"}
        >
          <div className="max-w-2xl bg-white p-5 sm:p-7 rounded-2xl shadow-sm border border-gray-200">
            <h2 className="text-xl font-bold text-gray-900 mb-1">Student Profile Details</h2>
            <p className="text-sm text-gray-500 mb-5">
              Manage your personal and contact information.
            </p>

            {profileFeedback.text && (
              <div
                className={`mb-5 p-3 rounded-lg text-sm border ${
                  profileFeedback.isError
                    ? "bg-red-50 text-red-700 border-red-200"
                    : "bg-green-50 text-green-700 border-green-200"
                }`}
              >
                {profileFeedback.text}
              </div>
            )}

            <form onSubmit={handleProfileSubmit} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Student ID
                </label>
                <input
                  type="text"
                  disabled
                  value={studentDisplayId}
                  className="w-full px-3 py-2 bg-gray-100 border border-gray-200 rounded-lg text-sm text-gray-500 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Registered Email Address
                </label>
                <input
                  type="email"
                  disabled
                  value={student.email}
                  className="w-full px-3 py-2 bg-gray-100 border border-gray-200 rounded-lg text-sm text-gray-500 cursor-not-allowed"
                />
                <p className="text-sm text-gray-400 mt-1">
                  Email address cannot be changed once registered.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={profileForm.full_name}
                  onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Contact Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  maxLength={15}
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={profileUpdating}
                className="py-2.5 px-6 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-sm text-sm transition disabled:opacity-60 cursor-pointer"
              >
                {profileUpdating ? "Saving Changes..." : "Save Profile"}
              </button>
            </form>
          </div>
        </div>

        {/* TAB 5: ONLINE LEARNING & PRACTICE */}
        <div
          id="panel-learning"
          role="tabpanel"
          aria-labelledby="tab-learning"
          hidden={activeTab !== "learning"}
        >
          <OnlineLearningHub />
        </div>
      </div>

      {/* Enroll In Course Modal */}
      {enrollModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 relative">
            <button
              onClick={() => setEnrollModalOpen(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 p-1 rounded-full cursor-pointer"
              aria-label="Close"
            >
              âœ•
            </button>

            <h3 className="text-xl font-bold text-gray-900 mb-1">Enroll in Course</h3>
            <p className="text-sm text-gray-500 mb-4">
              Select an academy course to submit your enrollment request.
            </p>

            {enrollFeedback.text && (
              <div
                className={`mb-4 p-3 rounded-lg text-sm border ${
                  enrollFeedback.isError
                    ? "bg-red-50 text-red-700 border-red-200"
                    : "bg-green-50 text-green-700 border-green-200"
                }`}
              >
                {enrollFeedback.text}
              </div>
            )}

            <form onSubmit={handleEnrollSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Select Course
                </label>
                <select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                >
                  {availableCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.duration || "Standard"} â€¢ {c.category_label || "All Levels"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEnrollModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={enrolling || !selectedCourseId}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold transition disabled:opacity-60 cursor-pointer"
                >
                  {enrolling ? "Submitting..." : "Confirm Enrollment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* COURSE MATERIALS VIEWER MODAL */}
      {viewingMaterialsCourse && (
        <CourseMaterialsModal
          courseId={viewingMaterialsCourse.id}
          courseName={viewingMaterialsCourse.name}
          onClose={() => setViewingMaterialsCourse(null)}
        />
      )}

      {/* TERMS ACCEPTANCE REQUIRED MODAL (FOR ACTIVATED STUDENTS WHO HAVE NOT ACCEPTED) */}
      {student && !student.must_change_password && (student.must_agree_to_terms || student.agreed_to_terms === false) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/80 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-gray-100">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center text-lg font-bold">
                <i className="bi bi-shield-lock-fill"></i>
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Terms &amp; Privacy Consent Required</h3>
                <p className="text-sm text-gray-500">English World Academy Student Portal</p>
              </div>
            </div>

            <div className="text-sm text-gray-600 space-y-3 mb-5 leading-relaxed bg-gray-50 p-4 rounded-xl border border-gray-200">
              <p>
                Welcome back, <strong>{student.full_name || "Student"}</strong>. Before accessing your courses, study materials, and online learning modules, you must review and agree to our institutional policies:
              </p>
              <ul className="list-disc pl-4 space-y-1 text-gray-700">
                <li>Admissions and course fees are administered strictly offline at our Dharwad center.</li>
                <li>Course materials and audio recordings are proprietary and for enrolled student use only.</li>
                <li>Your personal learning progress and credentials are securely protected.</li>
              </ul>
            </div>

            {termsError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex items-center gap-2">
                <i className="bi bi-exclamation-circle-fill"></i>
                <span>{termsError}</span>
              </div>
            )}

            <div className="mb-6 p-3 rounded-lg border border-blue-200 bg-blue-50/50">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  id="consent_checkbox_dashboard"
                  checked={termsChecked}
                  onChange={(e) => setTermsChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                />
                <span className="text-sm text-gray-700 font-medium leading-normal">
                  I have read, understood, and agree to the{" "}
                  <Link to="/terms" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-semibold hover:text-blue-800">
                    Terms &amp; Conditions
                  </Link>{" "}
                  and{" "}
                  <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-semibold hover:text-blue-800">
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={handleLogout}
                className="px-4 py-2 text-sm font-semibold text-gray-600 hover:text-red-600 hover:bg-gray-100 rounded-lg cursor-pointer"
              >
                Sign Out
              </button>
              <button
                type="button"
                disabled={!termsChecked || acceptingTerms}
                onClick={handleAcceptTerms}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-bold transition disabled:opacity-50 cursor-pointer"
              >
                {acceptingTerms ? "Recording Consent..." : "Accept & Continue"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}





