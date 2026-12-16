import React, { useState, useEffect, useCallback } from "react";
import { resolveApiUrl } from "../../services/apiClient";

export default function AdminReports() {
  const [activeTab, setActiveTab] = useState("overview"); // overview | students | courses | learning | enquiries_reviews
  const [datePreset, setDatePreset] = useState("all"); // all | 7d | 30d | 90d | custom
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // Data states
  const [overviewData, setOverviewData] = useState(null);
  const [studentsData, setStudentsData] = useState(null);
  const [coursesData, setCoursesData] = useState(null);
  const [learningData, setLearningData] = useState(null);
  const [enquiriesReviewsData, setEnquiriesReviewsData] = useState(null);

  // Student filtering states
  const [studentSearch, setStudentSearch] = useState("");
  const [studentStatus, setStudentStatus] = useState("all");
  const [enrollmentStatus, setEnrollmentStatus] = useState("all");
  const [enquiryStatus, setEnquiryStatus] = useState("all");
  const [reviewStatus, setReviewStatus] = useState("all");
  const [exportingKey, setExportingKey] = useState("");

  // Handle Preset change
  const handlePresetChange = (preset) => {
    setDatePreset(preset);
    const now = new Date();
    if (preset === "all") {
      setStartDate("");
      setEndDate("");
    } else if (preset === "7d") {
      const past = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      setStartDate(past.toISOString().split("T")[0]);
      setEndDate(now.toISOString().split("T")[0]);
    } else if (preset === "30d") {
      const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      setStartDate(past.toISOString().split("T")[0]);
      setEndDate(now.toISOString().split("T")[0]);
    } else if (preset === "90d") {
      const past = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      setStartDate(past.toISOString().split("T")[0]);
      setEndDate(now.toISOString().split("T")[0]);
    }
  };

  // Build query string
  const buildQuery = useCallback(() => {
    const params = new URLSearchParams();
    if (startDate) params.append("start_date", startDate);
    if (endDate) params.append("end_date", endDate);
    return params.toString() ? `?${params.toString()}` : "";
  }, [startDate, endDate]);

  // Fetch data depending on active tab
  const fetchReportData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    const qs = buildQuery();

    try {
      if (activeTab === "overview") {
        const res = await fetch(resolveApiUrl(`/api/admin/reports/overview/${qs}`), { credentials: "include" });
        if (!res.ok) throw new Error("Failed to load overview report.");
        setOverviewData(await res.json());
      } else if (activeTab === "students") {
        const studentQs = new URLSearchParams();
        if (startDate) studentQs.append("start_date", startDate);
        if (endDate) studentQs.append("end_date", endDate);
        if (studentSearch) studentQs.append("search", studentSearch);
        if (studentStatus !== "all") studentQs.append("status", studentStatus);
        const url = `/api/admin/reports/students/${studentQs.toString() ? `?${studentQs.toString()}` : ""}`;
        const res = await fetch(resolveApiUrl(url), { credentials: "include" });
        if (!res.ok) throw new Error("Failed to load student reports.");
        setStudentsData(await res.json());
      } else if (activeTab === "courses") {
        const courseQs = new URLSearchParams();
        if (startDate) courseQs.append("start_date", startDate);
        if (endDate) courseQs.append("end_date", endDate);
        if (enrollmentStatus !== "all") courseQs.append("enrollment_status", enrollmentStatus);
        const res = await fetch(resolveApiUrl(`/api/admin/reports/courses/${courseQs.toString() ? `?${courseQs.toString()}` : ""}`), { credentials: "include" });
        if (!res.ok) throw new Error("Failed to load course reports.");
        setCoursesData(await res.json());
      } else if (activeTab === "learning") {
        const res = await fetch(resolveApiUrl(`/api/admin/reports/learning/${qs}`), { credentials: "include" });
        if (!res.ok) throw new Error("Failed to load learning reports.");
        setLearningData(await res.json());
      } else if (activeTab === "enquiries_reviews") {
        const erQs = new URLSearchParams();
        if (startDate) erQs.append("start_date", startDate);
        if (endDate) erQs.append("end_date", endDate);
        if (enquiryStatus !== "all") erQs.append("enquiry_status", enquiryStatus);
        if (reviewStatus !== "all") erQs.append("review_status", reviewStatus);
        const res = await fetch(resolveApiUrl(`/api/admin/reports/enquiries-reviews/${erQs.toString() ? `?${erQs.toString()}` : ""}`), { credentials: "include" });
        if (!res.ok) throw new Error("Failed to load enquiries and reviews reports.");
        setEnquiriesReviewsData(await res.json());
      }
    } catch (err) {
      setErrorMsg(err.message || "Failed to load report data.");
    } finally {
      setLoading(false);
    }
  }, [activeTab, buildQuery, startDate, endDate, studentSearch, studentStatus, enrollmentStatus, enquiryStatus, reviewStatus]);

  const handleExport = async (reportType, format, extraParams = {}) => {
    const key = `${reportType}_${format}`;
    setExportingKey(key);
    setErrorMsg("");
    try {
      const params = new URLSearchParams({ type: reportType, export_format: format });
      if (startDate) params.append("start_date", startDate);
      if (endDate) params.append("end_date", endDate);
      Object.entries(extraParams).forEach(([k, v]) => {
        if (v && v !== "all") params.append(k, v);
      });
      const res = await fetch(resolveApiUrl(`/api/admin/reports/export/?${params.toString()}`), {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`Failed to export ${reportType} ${format.toUpperCase()} report.`);
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const cd = res.headers.get("Content-Disposition") || "";
      const match = cd.match(/filename="([^"]+)"/);
      a.download = match ? match[1] : `ewa_${reportType}_report.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMsg(err.message || "Export failed.");
    } finally {
      setExportingKey("");
    }
  };

  const renderExportButtons = (reportType, extraParams = {}) => (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={exportingKey === `${reportType}_csv`}
        onClick={() => handleExport(reportType, "csv", extraParams)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition cursor-pointer"
      >
        <i className="bi bi-filetype-csv"></i>
        {exportingKey === `${reportType}_csv` ? "Exporting..." : "Export CSV"}
      </button>
      <button
        type="button"
        disabled={exportingKey === `${reportType}_pdf`}
        onClick={() => handleExport(reportType, "pdf", extraParams)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-blue-50 disabled:opacity-60 text-blue-900 border border-blue-200 text-xs font-semibold rounded-lg transition cursor-pointer"
      >
        <i className="bi bi-file-earmark-pdf-fill text-red-600"></i>
        {exportingKey === `${reportType}_pdf` ? "Exporting..." : "Export PDF"}
      </button>
    </div>
  );

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <i className="bi bi-bar-chart-line-fill text-amber-500"></i> Reports & Academy Analytics
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Data aggregation and reporting on students, enrollments, courses, learning activities, and enquiries.
          </p>
        </div>

        {/* Refresh button */}
        <button
          onClick={fetchReportData}
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-gray-700 hover:bg-gray-600 text-gray-200 text-xs font-semibold rounded-lg transition cursor-pointer self-start sm:self-auto"
        >
          <i className="bi bi-arrow-clockwise"></i> Refresh Metrics
        </button>
      </div>

      {/* Date Range Filtering Bar */}
      <div className="bg-gray-800 border border-gray-700 p-4 rounded-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-wrap text-xs">
          <span className="text-gray-400 font-semibold uppercase tracking-wider">Date Period:</span>
          {[
            { id: "all", label: "All Time" },
            { id: "7d", label: "Last 7 Days" },
            { id: "30d", label: "Last 30 Days" },
            { id: "90d", label: "Last 90 Days" },
            { id: "custom", label: "Custom Range" },
          ].map((preset) => (
            <button
              key={preset.id}
              onClick={() => handlePresetChange(preset.id)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                datePreset === preset.id
                  ? "bg-amber-500 text-gray-900 font-bold"
                  : "bg-gray-700 text-gray-300 hover:bg-gray-600"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Custom date range pickers */}
        <div className="flex items-center gap-2 text-xs">
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setDatePreset("custom");
            }}
            className="bg-gray-900 border border-gray-700 text-gray-200 px-2.5 py-1.5 rounded-lg focus:outline-none"
            aria-label="Start date"
          />
          <span className="text-gray-400 font-medium">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setDatePreset("custom");
            }}
            className="bg-gray-900 border border-gray-700 text-gray-200 px-2.5 py-1.5 rounded-lg focus:outline-none"
            aria-label="End date"
          />
          {(startDate || endDate) && (
            <button
              onClick={() => handlePresetChange("all")}
              className="text-gray-400 hover:text-white px-2 cursor-pointer"
              title="Clear date filter"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-700 gap-2 overflow-x-auto text-sm font-medium">
        {[
          { id: "overview", label: "Executive Overview", icon: "bi-speedometer2" },
          { id: "students", label: "Student Reports", icon: "bi-people" },
          { id: "courses", label: "Course Reports", icon: "bi-journal-bookmark" },
          { id: "learning", label: "Learning & Quizzes", icon: "bi-mortarboard" },
          { id: "enquiries_reviews", label: "Enquiries & Reviews", icon: "bi-chat-left-dots" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`pb-3 px-3 border-b-2 transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
              activeTab === tab.id
                ? "border-amber-500 text-amber-400 font-bold"
                : "border-transparent text-gray-400 hover:text-gray-200"
            }`}
          >
            <i className={`bi ${tab.icon}`}></i> {tab.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-950/40 border border-red-800 text-red-300 rounded-xl flex items-center justify-between text-sm">
          <span>{errorMsg}</span>
          <button onClick={fetchReportData} className="underline text-xs font-semibold cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {loading && (
        <div className="text-center py-16">
          <div className="w-8 h-8 border-3 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-xs text-gray-400 font-medium">Aggregating database report records...</p>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. EXECUTIVE OVERVIEW TAB */}
      {/* ========================================================================= */}
      {!loading && activeTab === "overview" && overviewData && (
        <div className="space-y-6">
          {/* KPI Cards Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-gray-800 border border-gray-700 p-5 rounded-2xl shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Students</span>
                <span className="px-2 py-0.5 rounded text-sm font-bold bg-blue-900/50 text-blue-300 border border-blue-700">
                  {overviewData.students?.active || 0} Active
                </span>
              </div>
              <h3 className="text-3xl font-extrabold text-white">{overviewData.students?.total || 0}</h3>
              <p className="text-xs text-gray-400 mt-1">
                +{overviewData.students?.new_in_period || 0} registered in selected period
              </p>
            </div>

            <div className="bg-gray-800 border border-gray-700 p-5 rounded-2xl shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Enrollments</span>
                <span className="px-2 py-0.5 rounded text-sm font-bold bg-emerald-900/50 text-emerald-300 border border-emerald-700">
                  {overviewData.courses?.approved_enrollments || 0} Approved
                </span>
              </div>
              <h3 className="text-3xl font-extrabold text-white">{overviewData.courses?.total_enrollments || 0}</h3>
              <p className="text-xs text-amber-400 mt-1">
                {overviewData.courses?.pending_enrollments || 0} pending review
              </p>
            </div>

            <div className="bg-gray-800 border border-gray-700 p-5 rounded-2xl shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Learning Pass Rate</span>
                <span className="px-2 py-0.5 rounded text-sm font-bold bg-purple-900/50 text-purple-300 border border-purple-700">
                  {overviewData.learning?.quizzes_passed || 0} Cleared
                </span>
              </div>
              <h3 className="text-3xl font-extrabold text-white">{overviewData.learning?.pass_rate || 0}%</h3>
              <p className="text-xs text-gray-400 mt-1">
                Across {overviewData.learning?.total_quiz_attempts || 0} quiz attempts taken
              </p>
            </div>

            <div className="bg-gray-800 border border-gray-700 p-5 rounded-2xl shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Student Satisfaction</span>
                <span className="text-amber-400 font-bold text-xs flex items-center gap-1">
                  <i className="bi bi-star-fill"></i> {overviewData.reviews?.average_rating || 0} / 5.0
                </span>
              </div>
              <h3 className="text-3xl font-extrabold text-white">{overviewData.reviews?.total || 0}</h3>
              <p className="text-xs text-gray-400 mt-1">
                {overviewData.reviews?.approved || 0} verified reviews published
              </p>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Course Popularity Bar Chart */}
            <div className="bg-gray-800 border border-gray-700 p-6 rounded-2xl shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-gray-700 pb-3">
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <i className="bi bi-trophy text-amber-500"></i> Course Popularity Rankings
                </h3>
                <span className="text-xs text-gray-400">Top courses by enrollments</span>
              </div>

              <div className="space-y-3 pt-1">
                {overviewData.courses?.popular_courses?.map((course) => {
                  const maxCount = Math.max(
                    ...overviewData.courses.popular_courses.map((c) => c.enrollment_count),
                    1
                  );
                  const pct = Math.round((course.enrollment_count / maxCount) * 100);

                  return (
                    <div key={course.id} className="space-y-1">
                      <div className="flex justify-between text-xs text-gray-300 font-medium">
                        <span className="truncate max-w-[70%]">{course.name}</span>
                        <span className="text-amber-400 font-bold">{course.enrollment_count} students</span>
                      </div>
                      <div className="w-full bg-gray-900 rounded-full h-2.5 overflow-hidden border border-gray-700">
                        <div
                          className="bg-gradient-to-r from-blue-500 to-indigo-600 h-2.5 rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(pct, 4)}%` }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
                {(!overviewData.courses?.popular_courses || overviewData.courses.popular_courses.length === 0) && (
                  <p className="text-center py-6 text-gray-400 text-xs">No course enrollments recorded.</p>
                )}
              </div>
            </div>

            {/* Learning Activities Breakdown */}
            <div className="bg-gray-800 border border-gray-700 p-6 rounded-2xl shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-gray-700 pb-3">
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <i className="bi bi-pie-chart text-emerald-400"></i> Completed Learning Activities
                </h3>
                <span className="text-xs text-gray-400">Module 9 Practice</span>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-1">
                <div className="p-4 bg-gray-900 border border-gray-700 rounded-xl">
                  <p className="text-sm font-bold uppercase tracking-wider text-blue-400">Grammar</p>
                  <p className="text-2xl font-bold text-white mt-1">
                    {overviewData.learning?.grammar_completions || 0}
                  </p>
                  <p className="text-sm text-gray-400">lessons completed</p>
                </div>

                <div className="p-4 bg-gray-900 border border-gray-700 rounded-xl">
                  <p className="text-sm font-bold uppercase tracking-wider text-emerald-400">Vocabulary</p>
                  <p className="text-2xl font-bold text-white mt-1">
                    {overviewData.learning?.vocabulary_mastered || 0}
                  </p>
                  <p className="text-sm text-gray-400">words mastered</p>
                </div>

                <div className="p-4 bg-gray-900 border border-gray-700 rounded-xl">
                  <p className="text-sm font-bold uppercase tracking-wider text-amber-400">Reading</p>
                  <p className="text-2xl font-bold text-white mt-1">
                    {overviewData.learning?.reading_completions || 0}
                  </p>
                  <p className="text-sm text-gray-400">passages solved</p>
                </div>

                <div className="p-4 bg-gray-900 border border-gray-700 rounded-xl">
                  <p className="text-sm font-bold uppercase tracking-wider text-purple-400">Listening</p>
                  <p className="text-2xl font-bold text-white mt-1">
                    {overviewData.learning?.listening_completions || 0}
                  </p>
                  <p className="text-sm text-gray-400">audios practiced</p>
                </div>
              </div>

              {/* Quiz performance snapshot */}
              <div className="p-3 bg-gray-900/60 rounded-xl border border-gray-700 flex items-center justify-between text-xs">
                <span className="text-gray-300">
                  Avg Quiz Score: <strong>{overviewData.learning?.average_score || 0} marks</strong>
                </span>
                <span className="text-emerald-400 font-bold">
                  {overviewData.learning?.quizzes_passed || 0} Passed / {overviewData.learning?.quizzes_failed || 0} Failed
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. STUDENT REPORTS TAB */}
      {/* ========================================================================= */}
      {!loading && activeTab === "students" && studentsData && (
        <div className="space-y-6">
          {/* Search & Status Filter */}
          <div className="bg-gray-800 border border-gray-700 p-4 rounded-xl flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <input
                type="text"
                placeholder="Search by student name, email, phone..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-400 w-full sm:w-80"
              />
              <select
                value={studentStatus}
                onChange={(e) => setStudentStatus(e.target.value)}
                className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white"
                aria-label="Filter student status"
              >
                <option value="all">All Students</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="text-xs text-gray-400 space-x-3">
                <span>Total: <strong className="text-white">{studentsData.summary?.total_matching || 0}</strong></span>
                <span>Active: <strong className="text-emerald-400">{studentsData.summary?.active_students || 0}</strong></span>
                <span>Inactive: <strong className="text-red-400">{studentsData.summary?.inactive_students || 0}</strong></span>
              </div>
              {renderExportButtons("students", { status: studentStatus, search: studentSearch })}
            </div>
          </div>

          {/* Students Admissions Table */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-gray-700 flex items-center justify-between">
              <h3 className="font-bold text-white text-base">Student Admission & Registration Log</h3>
              <span className="text-xs text-gray-400">Showing up to 100 recent students</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-300">
                <thead className="bg-gray-900/60 text-gray-400 uppercase font-semibold border-b border-gray-700">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Account Status</th>
                    <th className="py-3 px-4">Approved Courses</th>
                    <th className="py-3 px-4">Pending Requests</th>
                    <th className="py-3 px-4">Admission Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {studentsData.students?.map((s) => (
                    <tr key={s.id} className="hover:bg-gray-750">
                      <td className="py-3 px-4">
                        <p className="font-bold text-white">{s.full_name}</p>
                        <p className="text-sm text-gray-400">ID #{s.id}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p>{s.email}</p>
                        <p className="text-gray-400">{s.phone}</p>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-sm font-bold ${
                            s.is_active
                              ? "bg-emerald-900/50 text-emerald-300 border border-emerald-700"
                              : "bg-red-900/50 text-red-300 border border-red-700"
                          }`}
                        >
                          {s.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {s.approved_courses && s.approved_courses.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {s.approved_courses.map((ac, idx) => (
                              <span key={idx} className="px-2 py-0.5 bg-blue-900/40 text-blue-300 rounded text-sm border border-blue-700">
                                {ac}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-gray-400 italic">None</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {s.pending_courses && s.pending_courses.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {s.pending_courses.map((pc, idx) => (
                              <span key={idx} className="px-2 py-0.5 bg-amber-900/40 text-amber-300 rounded text-sm border border-amber-700">
                                {pc}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-gray-400">
                        {s.date_joined ? new Date(s.date_joined).toLocaleDateString() : "—"}
                      </td>
                    </tr>
                  ))}
                  {(!studentsData.students || studentsData.students.length === 0) && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-gray-400">
                        No students matching the criteria found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. COURSE REPORTS TAB */}
      {/* ========================================================================= */}
      {!loading && activeTab === "courses" && coursesData && (
        <div className="space-y-6">
          {/* Summary Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-gray-800 border border-gray-700 p-4 rounded-xl text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Total Courses</p>
              <p className="text-2xl font-bold text-white mt-1">{coursesData.summary?.total_courses || 0}</p>
              <p className="text-sm text-emerald-400">{coursesData.summary?.active_courses || 0} active</p>
            </div>
            <div className="bg-gray-800 border border-gray-700 p-4 rounded-xl text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Total Enrollments</p>
              <p className="text-2xl font-bold text-blue-400 mt-1">{coursesData.summary?.total_enrollments || 0}</p>
            </div>
            <div className="bg-gray-800 border border-gray-700 p-4 rounded-xl text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Approved</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">{coursesData.summary?.approved_enrollments || 0}</p>
            </div>
            <div className="bg-gray-800 border border-gray-700 p-4 rounded-xl text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Pending</p>
              <p className="text-2xl font-bold text-amber-400 mt-1">{coursesData.summary?.pending_enrollments || 0}</p>
            </div>
          </div>

          {/* Courses Detailed Table */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-gray-700 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-white text-base">Course-Wise Enrollment & Revenue Overview</h3>
                <p className="text-xs text-gray-400">Course fee and enrollment details (Admin only).</p>
              </div>
              {renderExportButtons("courses")}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-300">
                <thead className="bg-gray-900/60 text-gray-400 uppercase font-semibold border-b border-gray-700">
                  <tr>
                    <th className="py-3 px-4">Course Name</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Duration</th>
                    <th className="py-3 px-4">Fee (INR)</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-center">Total Enrolled</th>
                    <th className="py-3 px-4 text-center">Approved</th>
                    <th className="py-3 px-4 text-center">Pending</th>
                    <th className="py-3 px-4 text-center">Rejected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {coursesData.courses?.map((c) => (
                    <tr key={c.id} className="hover:bg-gray-750">
                      <td className="py-3 px-4 font-bold text-white">{c.name}</td>
                      <td className="py-3 px-4">{c.category}</td>
                      <td className="py-3 px-4 text-gray-400">{c.duration}</td>
                      <td className="py-3 px-4 font-mono font-bold text-amber-400">
                        {c.fee !== null ? `₹${c.fee}` : "Free / Standard"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-sm font-bold ${
                            c.is_active
                              ? "bg-emerald-900/50 text-emerald-300 border border-emerald-700"
                              : "bg-gray-700 text-gray-400"
                          }`}
                        >
                          {c.is_active ? "Active" : "Archived"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-white">{c.total_enrollments}</td>
                      <td className="py-3 px-4 text-center text-emerald-400 font-bold">{c.approved_enrollments}</td>
                      <td className="py-3 px-4 text-center text-amber-400 font-bold">{c.pending_enrollments}</td>
                      <td className="py-3 px-4 text-center text-red-400 font-bold">{c.rejected_enrollments}</td>
                    </tr>
                  ))}
                  {(!coursesData.courses || coursesData.courses.length === 0) && (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-gray-400">
                        No courses found in database.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Enrollment Records Table (Approved / Pending / Rejected) */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-gray-700 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-white text-base">Enrollment Status Records</h3>
                <p className="text-xs text-gray-400">Approved, pending, and rejected student course enrollments.</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={enrollmentStatus}
                  onChange={(e) => setEnrollmentStatus(e.target.value)}
                  className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-white"
                  aria-label="Filter enrollment status"
                >
                  <option value="all">All Statuses</option>
                  <option value="approved">Approved</option>
                  <option value="pending">Pending</option>
                  <option value="rejected">Rejected</option>
                </select>
                {renderExportButtons("enrollments", { status: enrollmentStatus })}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-300">
                <thead className="bg-gray-900/60 text-gray-400 uppercase font-semibold border-b border-gray-700">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Course</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Enrolled Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {(coursesData.enrollments || []).map((enr) => (
                    <tr key={enr.id} className="hover:bg-gray-750">
                      <td className="py-3 px-4">
                        <div className="font-bold text-white">{enr.student_name}</div>
                        <div className="text-sm text-gray-400">{enr.student_email}</div>
                      </td>
                      <td className="py-3 px-4 font-medium text-gray-200">{enr.course_name}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-sm font-bold uppercase ${
                            enr.status === "approved"
                              ? "bg-emerald-900/50 text-emerald-300 border border-emerald-700"
                              : enr.status === "pending"
                              ? "bg-amber-900/50 text-amber-300 border border-amber-700"
                              : "bg-red-900/50 text-red-300 border border-red-700"
                          }`}
                        >
                          {enr.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-gray-400">
                        {enr.enrolled_at ? new Date(enr.enrolled_at).toLocaleDateString() : "—"}
                      </td>
                    </tr>
                  ))}
                  {(!coursesData.enrollments || coursesData.enrollments.length === 0) && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-gray-400">
                        No enrollment records match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. LEARNING & QUIZZES TAB */}
      {/* ========================================================================= */}
      {!loading && activeTab === "learning" && learningData && (
        <div className="space-y-6">
          {/* Summary Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-gray-800 border border-gray-700 p-4 rounded-xl text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Activities Done</p>
              <p className="text-2xl font-bold text-blue-400 mt-1">
                {learningData.summary?.total_activities_completed || 0}
              </p>
            </div>
            <div className="bg-gray-800 border border-gray-700 p-4 rounded-xl text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Total Quiz Attempts</p>
              <p className="text-2xl font-bold text-purple-400 mt-1">
                {learningData.summary?.total_quiz_attempts || 0}
              </p>
            </div>
            <div className="bg-gray-800 border border-gray-700 p-4 rounded-xl text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Assessments Cleared</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">
                {learningData.summary?.passed_quiz_attempts || 0}
              </p>
            </div>
            <div className="bg-gray-800 border border-gray-700 p-4 rounded-xl text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Overall Pass Rate</p>
              <p className="text-2xl font-bold text-amber-400 mt-1">
                {learningData.summary?.overall_pass_rate || 0}%
              </p>
            </div>
          </div>

          {/* Quiz Performance Table */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-gray-700 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-white text-base">Quiz-Wise Performance Analytics</h3>
                <p className="text-xs text-gray-400">Summary of attempt counts, averages, and pass percentages per quiz.</p>
              </div>
              {renderExportButtons("learning")}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-300">
                <thead className="bg-gray-900/60 text-gray-400 uppercase font-semibold border-b border-gray-700">
                  <tr>
                    <th className="py-3 px-4">Quiz Title</th>
                    <th className="py-3 px-4">Difficulty</th>
                    <th className="py-3 px-4">Pass Req (%)</th>
                    <th className="py-3 px-4 text-center">Attempts</th>
                    <th className="py-3 px-4 text-center">Passed</th>
                    <th className="py-3 px-4 text-center">Failed</th>
                    <th className="py-3 px-4 text-center">Pass Rate</th>
                    <th className="py-3 px-4 text-center">Avg Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {learningData.quiz_performance?.map((qp) => (
                    <tr key={qp.quiz_id} className="hover:bg-gray-750">
                      <td className="py-3 px-4 font-bold text-white">{qp.title}</td>
                      <td className="py-3 px-4 uppercase text-sm font-bold text-gray-400">{qp.difficulty}</td>
                      <td className="py-3 px-4">{qp.pass_percentage}%</td>
                      <td className="py-3 px-4 text-center font-bold text-white">{qp.total_attempts}</td>
                      <td className="py-3 px-4 text-center text-emerald-400 font-bold">{qp.passed_attempts}</td>
                      <td className="py-3 px-4 text-center text-red-400 font-bold">{qp.failed_attempts}</td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-sm font-bold ${
                            qp.pass_rate >= 70
                              ? "bg-emerald-900/50 text-emerald-300"
                              : "bg-amber-900/50 text-amber-300"
                          }`}
                        >
                          {qp.pass_rate}%
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center font-mono font-bold text-blue-400">
                        {qp.average_score} / {qp.total_marks || "—"}
                      </td>
                    </tr>
                  ))}
                  {(!learningData.quiz_performance || learningData.quiz_performance.length === 0) && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-gray-400">
                        No quiz records available.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Quiz Attempts Log */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-gray-700">
              <h3 className="font-bold text-white text-base">Individual Student Quiz Attempt Results</h3>
              <p className="text-xs text-gray-400">Recent student assessment results (answers securely kept on server).</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-300">
                <thead className="bg-gray-900/60 text-gray-400 uppercase font-semibold border-b border-gray-700">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Quiz Title</th>
                    <th className="py-3 px-4">Score</th>
                    <th className="py-3 px-4">Percentage</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Submitted At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {learningData.recent_attempts?.map((att) => (
                    <tr key={att.id} className="hover:bg-gray-750">
                      <td className="py-3 px-4">
                        <p className="font-bold text-white">{att.student_name}</p>
                        <p className="text-sm text-gray-400">{att.student_email}</p>
                      </td>
                      <td className="py-3 px-4">{att.quiz_title}</td>
                      <td className="py-3 px-4 font-mono font-bold">
                        {att.score} / {att.total_marks}
                      </td>
                      <td className="py-3 px-4 font-bold">{att.percentage}%</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-sm font-bold ${
                            att.passed
                              ? "bg-emerald-900/50 text-emerald-300 border border-emerald-700"
                              : "bg-red-900/50 text-red-300 border border-red-700"
                          }`}
                        >
                          {att.passed ? "Passed" : "Failed"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-gray-400">
                        {att.submitted_at ? new Date(att.submitted_at).toLocaleString() : "—"}
                      </td>
                    </tr>
                  ))}
                  {(!learningData.recent_attempts || learningData.recent_attempts.length === 0) && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-gray-400">
                        No quiz attempts recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. ENQUIRIES & REVIEWS TAB */}
      {/* ========================================================================= */}
      {!loading && activeTab === "enquiries_reviews" && enquiriesReviewsData && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Enquiries Card */}
            <div className="bg-gray-800 border border-gray-700 p-6 rounded-2xl shadow-sm space-y-4">
              <div className="border-b border-gray-700 pb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-white text-base flex items-center gap-2">
                    <i className="bi bi-envelope-paper-fill text-blue-400"></i> Contact & Demo Enquiries
                  </h3>
                  <p className="text-xs text-gray-400">Status distribution and volume</p>
                </div>
                {renderExportButtons("enquiries", { status: enquiryStatus })}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-gray-900 border border-gray-700 rounded-xl text-center">
                  <p className="text-sm font-bold uppercase tracking-wider text-blue-400">New</p>
                  <p className="text-xl font-bold text-white mt-0.5">
                    {enquiriesReviewsData.enquiries?.new || 0}
                  </p>
                </div>
                <div className="p-3 bg-gray-900 border border-gray-700 rounded-xl text-center">
                  <p className="text-sm font-bold uppercase tracking-wider text-amber-400">In Progress</p>
                  <p className="text-xl font-bold text-white mt-0.5">
                    {enquiriesReviewsData.enquiries?.in_progress || 0}
                  </p>
                </div>
                <div className="p-3 bg-gray-900 border border-gray-700 rounded-xl text-center">
                  <p className="text-sm font-bold uppercase tracking-wider text-emerald-400">Resolved</p>
                  <p className="text-xl font-bold text-white mt-0.5">
                    {enquiriesReviewsData.enquiries?.resolved || 0}
                  </p>
                </div>
                <div className="p-3 bg-gray-900 border border-gray-700 rounded-xl text-center">
                  <p className="text-sm font-bold uppercase tracking-wider text-gray-400">Archived</p>
                  <p className="text-xl font-bold text-white mt-0.5">
                    {enquiriesReviewsData.enquiries?.archived || 0}
                  </p>
                </div>
              </div>

              <div className="pt-2 text-xs text-gray-400 flex justify-between border-t border-gray-700">
                <span>Total Enquiries: <strong className="text-white">{enquiriesReviewsData.enquiries?.total || 0}</strong></span>
                <span className="text-amber-400 font-semibold">
                  {(enquiriesReviewsData.enquiries?.new || 0) + (enquiriesReviewsData.enquiries?.in_progress || 0)} Actionable
                </span>
              </div>
            </div>

            {/* Reviews Rating Analysis */}
            <div className="bg-gray-800 border border-gray-700 p-6 rounded-2xl shadow-sm space-y-4">
              <div className="border-b border-gray-700 pb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-white text-base flex items-center gap-2">
                    <i className="bi bi-star-fill text-amber-500"></i> Student Reviews & Ratings
                  </h3>
                  <p className="text-xs text-gray-400">Rating distribution and approval statistics</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-xl font-extrabold text-amber-400 flex items-center gap-1">
                      <i className="bi bi-star-fill text-base"></i> {enquiriesReviewsData.reviews?.average_rating || 0}
                    </p>
                    <p className="text-sm text-gray-400">Avg Rating</p>
                  </div>
                  {renderExportButtons("reviews", { status: reviewStatus })}
                </div>
              </div>

              {/* Star Distribution bars */}
              <div className="space-y-2 pt-1">
                {[5, 4, 3, 2, 1].map((stars) => {
                  const count = enquiriesReviewsData.reviews?.rating_distribution?.[`${stars}_stars`] || 0;
                  const total = enquiriesReviewsData.reviews?.total || 1;
                  const pct = Math.round((count / (total > 0 ? total : 1)) * 100);

                  return (
                    <div key={stars} className="flex items-center gap-3 text-xs">
                      <span className="w-12 text-gray-300 font-medium">{stars} Stars</span>
                      <div className="flex-1 bg-gray-900 rounded-full h-2 border border-gray-700 overflow-hidden">
                        <div
                          className="bg-amber-500 h-2 rounded-full"
                          style={{ width: `${pct}%` }}
                        ></div>
                      </div>
                      <span className="w-10 text-right text-gray-400">{count}</span>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 text-xs text-gray-400 flex justify-between border-t border-gray-700">
                <span>Approved: <strong className="text-emerald-400">{enquiriesReviewsData.reviews?.approved || 0}</strong></span>
                <span>Pending Moderation: <strong className="text-amber-400">{enquiriesReviewsData.reviews?.pending || 0}</strong></span>
              </div>
            </div>
          </div>

          {/* Enquiry Records Table */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-gray-700 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-white text-base">Enquiry Records</h3>
                <p className="text-xs text-gray-400">Filter by enquiry status and export tabular records.</p>
              </div>
              <select
                value={enquiryStatus}
                onChange={(e) => setEnquiryStatus(e.target.value)}
                className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-white"
                aria-label="Filter enquiry status"
              >
                <option value="all">All Enquiry Statuses</option>
                <option value="new">New</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-300">
                <thead className="bg-gray-900/60 text-gray-400 uppercase font-semibold border-b border-gray-700">
                  <tr>
                    <th className="py-3 px-4">Visitor</th>
                    <th className="py-3 px-4">Message</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {(enquiriesReviewsData.enquiries?.records || []).map((item) => (
                    <tr key={item.id} className="hover:bg-gray-750">
                      <td className="py-3 px-4">
                        <div className="font-bold text-white">{item.full_name}</div>
                        <div className="text-sm text-gray-400">{item.email} {item.phone ? `• ${item.phone}` : ""}</div>
                      </td>
                      <td className="py-3 px-4 max-w-xs truncate">{item.message}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-sm font-bold uppercase bg-blue-900/50 text-blue-300 border border-blue-700">
                          {(item.status ?? "").replace("_", " ")}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-gray-400">
                        {item.created_at ? new Date(item.created_at).toLocaleDateString() : "—"}
                      </td>
                    </tr>
                  ))}
                  {(!enquiriesReviewsData.enquiries?.records || enquiriesReviewsData.enquiries.records.length === 0) && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-gray-400">
                        No enquiry records match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Review Records Table */}
          <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-gray-700 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-white text-base">Review Records</h3>
                <p className="text-xs text-gray-400">Filter by moderation approval status.</p>
              </div>
              <select
                value={reviewStatus}
                onChange={(e) => setReviewStatus(e.target.value)}
                className="bg-gray-900 border border-gray-700 rounded-lg px-3 py-1.5 text-xs text-white"
                aria-label="Filter review status"
              >
                <option value="all">All Reviews</option>
                <option value="approved">Approved Only</option>
                <option value="pending">Pending Moderation</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-300">
                <thead className="bg-gray-900/60 text-gray-400 uppercase font-semibold border-b border-gray-700">
                  <tr>
                    <th className="py-3 px-4">Reviewer</th>
                    <th className="py-3 px-4">Rating</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Message</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {(enquiriesReviewsData.reviews?.records || []).map((rev) => (
                    <tr key={rev.id} className="hover:bg-gray-750">
                      <td className="py-3 px-4 font-bold text-white">{rev.name}</td>
                      <td className="py-3 px-4 text-amber-400 font-bold">{rev.rating}/5</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-sm font-bold ${
                            rev.approved
                              ? "bg-emerald-900/50 text-emerald-300 border border-emerald-700"
                              : "bg-amber-900/50 text-amber-300 border border-amber-700"
                          }`}
                        >
                          {rev.approved ? "Approved" : "Pending"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-gray-300 max-w-md truncate">{rev.message}</td>
                    </tr>
                  ))}
                  {(!enquiriesReviewsData.reviews?.records || enquiriesReviewsData.reviews.records.length === 0) && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-gray-400">
                        No review records match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
