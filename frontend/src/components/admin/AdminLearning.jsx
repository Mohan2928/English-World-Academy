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

export default function AdminLearning() {
  const [activeTab, setActiveTab] = useState("grammar"); // grammar | vocabulary | reading | listening | quizzes | attempts
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [feedback, setFeedback] = useState({ text: "", isError: false });

  // Active courses for assignment
  const [activeCourses, setActiveCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState("");

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({});
  const [formError, setFormError] = useState("");
  const [audioFile, setAudioFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Written Quiz Evaluation Modal State
  const [evalAttempt, setEvalAttempt] = useState(null);
  const [evalInputs, setEvalInputs] = useState({});
  const [evalError, setEvalError] = useState("");
  const [evalSubmitting, setEvalSubmitting] = useState(false);
  const [regradeConfirmOpen, setRegradeConfirmOpen] = useState(false);
  const [correctionReason, setCorrectionReason] = useState("");

  const fetchActiveCourses = useCallback(async () => {
    setCoursesLoading(true);
    setCoursesError("");
    try {
      const res = await fetch(resolveApiUrl("/api/admin/courses/?is_active=true"), { credentials: "include" });
      if (!res.ok) {
        throw new Error("Unable to load active courses.");
      }
      const data = await res.json();
      setActiveCourses(Array.isArray(data) ? data.filter((c) => c.is_active !== false) : []);
    } catch (err) {
      setActiveCourses([]);
      setCoursesError(err.message || "Failed to load active courses.");
    } finally {
      setCoursesLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchActiveCourses();
  }, [fetchActiveCourses]);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      let endpoint = `/api/admin/learning/${activeTab}/`;
      if (activeTab === "attempts") {
        endpoint = "/api/admin/learning/quiz-attempts/";
      }
      const res = await fetch(resolveApiUrl(endpoint), { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data) ? data : []);
      } else {
        setItems([]);
      }
    } catch {
      setItems([]);
      setFeedback({ text: "Failed to fetch data.", isError: true });
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleTogglePublish = async (item) => {
    try {
      const csrf = await getCsrfToken();
      const res = await fetch(resolveApiUrl(`/api/admin/learning/${activeTab}/${item.id}/`), {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrf },
        body: JSON.stringify({ is_published: !item.is_published }),
      });
      if (!res.ok) throw new Error("Failed to update status.");
      fetchItems();
      setFeedback({
        text: `Updated '${item.title || item.word}' publication status.`,
        isError: false,
      });
    } catch (err) {
      setFeedback({ text: err.message, isError: true });
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Are you sure you want to delete '${item.title || item.word}'?`)) return;
    try {
      const csrf = await getCsrfToken();
      const res = await fetch(resolveApiUrl(`/api/admin/learning/${activeTab}/${item.id}/`), {
        method: "DELETE",
        credentials: "include",
        headers: { "X-CSRFToken": csrf },
      });
      if (!res.ok) throw new Error("Failed to delete record.");
      fetchItems();
      setFeedback({ text: "Record successfully deleted.", isError: false });
    } catch (err) {
      setFeedback({ text: err.message, isError: true });
    }
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setAudioFile(null);
    setFormError("");
    if (activeTab === "grammar") {
      setFormData({
        course: "",
        topic: "",
        title: "",
        difficulty: "beginner",
        explanation: "",
        examples: '[\n  "She works in an office.",\n  "They are playing soccer."\n]',
        exercises: '[\n  {\n    "question": "She ___ (work) here.",\n    "options": ["works", "work"],\n    "answer": "works"\n  }\n]',
        order: 0,
        is_published: true,
      });
    } else if (activeTab === "vocabulary") {
      setFormData({
        course: "",
        word: "",
        pronunciation: "",
        part_of_speech: "noun",
        definition: "",
        difficulty: "beginner",
        topic: "General",
        example_sentences: '[\n  "She read a captivating book."\n]',
        practice_questions: '[\n  {\n    "question": "What is the synonym of this word?",\n    "answer": "Answer here"\n  }\n]',
        is_published: true,
      });
    } else if (activeTab === "reading") {
      setFormData({
        course: "",
        title: "",
        difficulty: "intermediate",
        passage: "",
        questions: '[\n  {\n    "type": "mcq",\n    "question": "What is the main topic of the text?",\n    "options": ["Topic A", "Topic B", "Topic C"],\n    "correct_answer": "Topic A"\n  }\n]',
        order: 0,
        is_published: true,
      });
    } else if (activeTab === "listening") {
      setFormData({
        course: "",
        title: "",
        difficulty: "intermediate",
        description: "",
        questions: '[\n  {\n    "question": "Where does the conversation take place?",\n    "options": ["Airport", "Library", "Office"],\n    "correct_answer": "Airport"\n  }\n]',
        order: 0,
        is_published: true,
      });
    } else if (activeTab === "quizzes") {
      setFormData({
        course: "",
        title: "",
        difficulty: "beginner",
        pass_percentage: 70,
        time_limit_minutes: 15,
        questions: '[\n  {\n    "id": 1,\n    "prompt": "Choose the correct past tense of go.",\n    "question_type": "single_choice",\n    "options": ["went", "gone", "goed"],\n    "correct_answer": "went",\n    "marks": 1,\n    "explanation": "Went is the irregular past tense of go."\n  }\n]',
        is_published: true,
      });
    }
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setAudioFile(null);
    setFormError("");
    const copy = { ...item, course: item.course ? String(item.course) : "" };
    if (copy.examples && typeof copy.examples !== "string") {
      copy.examples = JSON.stringify(copy.examples, null, 2);
    }
    if (copy.exercises && typeof copy.exercises !== "string") {
      copy.exercises = JSON.stringify(copy.exercises, null, 2);
    }
    if (copy.example_sentences && typeof copy.example_sentences !== "string") {
      copy.example_sentences = JSON.stringify(copy.example_sentences, null, 2);
    }
    if (copy.practice_questions && typeof copy.practice_questions !== "string") {
      copy.practice_questions = JSON.stringify(copy.practice_questions, null, 2);
    }
    if (copy.questions && typeof copy.questions !== "string") {
      copy.questions = JSON.stringify(copy.questions, null, 2);
    }
    setFormData(copy);
    setModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!formData.course) {
      setFormError("Please select an active course before saving.");
      return;
    }

    setSubmitting(true);
    setFeedback({ text: "", isError: false });

    try {
      const csrf = await getCsrfToken();
      let res;

      if (activeTab === "listening" && audioFile) {
        // Multipart Form
        const fd = new FormData();
        fd.append("course", String(formData.course));
        fd.append("title", formData.title || "");
        fd.append("difficulty", formData.difficulty || "intermediate");
        fd.append("description", formData.description || formData.transcript || "");
        fd.append("is_published", formData.is_published ? "true" : "false");
        fd.append("order", formData.order || "0");
        if (formData.questions) {
          fd.append("questions", formData.questions);
        }
        fd.append("audio_file", audioFile);

        const url = editingItem
          ? `/api/admin/learning/listening/${editingItem.id}/`
          : "/api/admin/learning/listening/";
        res = await fetch(resolveApiUrl(url), {
          method: editingItem ? "PATCH" : "POST",
          credentials: "include",
          headers: { "X-CSRFToken": csrf },
          body: fd,
        });
      } else {
        // JSON Payload
        const payload = { ...formData, course: Number(formData.course) };
        // Parse JSON fields safely
        ["examples", "exercises", "example_sentences", "practice_questions", "questions"].forEach((k) => {
          if (payload[k] && typeof payload[k] === "string") {
            try {
              payload[k] = JSON.parse(payload[k]);
            } catch {
              throw new Error(`Invalid JSON syntax in field: ${k}`);
            }
          }
        });

        const url = editingItem
          ? `/api/admin/learning/${activeTab}/${editingItem.id}/`
          : `/api/admin/learning/${activeTab}/`;
        res = await fetch(resolveApiUrl(url), {
          method: editingItem ? "PATCH" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json", "X-CSRFToken": csrf },
          body: JSON.stringify(payload),
        });
      }

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        const msg =
          errorData.detail ||
          (Array.isArray(errorData.course) ? errorData.course[0] : errorData.course) ||
          JSON.stringify(errorData) ||
          "Failed to save record.";
        setFormError(msg);
        throw new Error(msg);
      }

      setModalOpen(false);
      fetchItems();
      setFeedback({
        text: `Successfully ${editingItem ? "updated" : "created"} learning resource.`,
        isError: false,
      });
    } catch (err) {
      setFormError(err.message);
      setFeedback({ text: err.message, isError: true });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">English Learning Management</h1>
            <p className="text-base text-gray-400 mt-1">
              Manage grammar lessons, vocabulary, reading & listening exercises, quizzes, and student attempts.
            </p>
        </div>

        {activeTab !== "attempts" && (
          <button
            onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-base rounded-lg shadow-sm transition cursor-pointer"
          >
            <i className="bi bi-plus-circle-fill"></i> Add New Content
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-700 gap-2 overflow-x-auto text-base font-medium">
        {[
          { id: "grammar", label: "Grammar Lessons", icon: "bi-book" },
          { id: "vocabulary", label: "Vocabulary", icon: "bi-translate" },
          { id: "reading", label: "Reading Passages", icon: "bi-file-text" },
          { id: "listening", label: "Listening Audio", icon: "bi-headphones" },
          { id: "quizzes", label: "Assessment Quizzes", icon: "bi-patch-check" },
          { id: "attempts", label: "Student Attempts", icon: "bi-people" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              setFeedback({ text: "", isError: false });
            }}
            className={`pb-3 px-3 border-b-2 transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
              activeTab === tab.id
                ? "border-blue-500 text-blue-400 font-bold"
                : "border-transparent text-gray-400 hover:text-gray-200"
            }`}
          >
            <i className={`bi ${tab.icon}`}></i> {tab.label}
          </button>
        ))}
      </div>

      {/* Feedback Banner */}
      {feedback.text && (
        <div
          className={`p-3 rounded-lg text-base font-medium flex items-center justify-between ${
            feedback.isError ? "bg-red-950/50 text-red-300 border border-red-800" : "bg-emerald-950/50 text-emerald-300 border border-emerald-800"
          }`}
        >
          <span>{feedback.text}</span>
          <button onClick={() => setFeedback({ text: "", isError: false })} className="text-sm font-bold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Content Table */}
      <div className="bg-gray-800 border border-gray-700 rounded-xl overflow-hidden shadow-sm">
        {loading ? (
            <div className="text-center py-12">
              <div className="w-8 h-8 border-3 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              <p className="text-sm text-gray-400 font-medium">Loading content records...</p>
            </div>
        ) : (
          <div className="overflow-x-auto">
            {activeTab === "attempts" ? (
              /* Student Attempts View */
              <table className="w-full text-left text-sm text-gray-300">
                <thead className="bg-gray-900/60 text-gray-400 uppercase font-semibold border-b border-gray-700">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Quiz Title</th>
                    <th className="py-3 px-4">Score</th>
                    <th className="py-3 px-4">Percentage</th>
                    <th className="py-3 px-4">Result</th>
                    <th className="py-3 px-4">Evaluated</th>
                    <th className="py-3 px-4">Submitted At</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {items.map((att) => {
                    const hasWritten = att.has_written_answers || (att.written_answers && Object.keys(att.written_answers).length > 0);
                    const submittedVal = att.submitted_at || att.created_at;
                    return (
                    <tr key={att.id} className="hover:bg-gray-750">
                      <td className="py-3 px-4 font-semibold text-white">
                        <div>{att.student_name || `Student #${att.student}`}</div>
                        {att.course_name && <div className="text-xs text-blue-400">{att.course_name}</div>}
                      </td>
                      <td className="py-3 px-4">{att.quiz_title}</td>
                      <td className="py-3 px-4 font-mono">
                        {att.score ?? att.auto_graded_score ?? 0} / {att.total_marks ?? att.total_auto_marks ?? 0}
                      </td>
                      <td className="py-3 px-4 font-bold">
                        {att.is_fully_evaluated ? `${att.percentage ?? 0}%` : "Pending"}
                      </td>
                      <td className="py-3 px-4">
                        {!att.is_fully_evaluated ? (
                          <span className="inline-block whitespace-nowrap px-2.5 py-0.5 rounded text-sm font-bold bg-amber-900/50 text-amber-300 border border-amber-700">
                            Pending Evaluation
                          </span>
                        ) : (
                          <span
                            className={`inline-block whitespace-nowrap px-2.5 py-0.5 rounded text-sm font-bold ${
                              att.passed
                                ? "bg-emerald-900/50 text-emerald-300 border border-emerald-700"
                                : "bg-red-900/50 text-red-300 border border-red-700"
                            }`}
                          >
                            {att.passed ? "Passed" : "Failed"}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {att.is_fully_evaluated ? (
                          <span className="text-emerald-400 font-semibold">Evaluated</span>
                        ) : (
                          <span className="text-amber-400 font-semibold">Pending Written Marks</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-gray-400">
                        {submittedVal ? new Date(submittedVal).toLocaleString() : "—"}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {hasWritten ? (
                          <button
                            type="button"
                            onClick={() => {
                              const initial = {};
                              Object.entries(att.written_answers || {}).forEach(([qid, w]) => {
                                initial[qid] = {
                                  marks_awarded: w.marks_awarded ?? "",
                                  feedback: w.feedback || "",
                                };
                              });
                              setEvalInputs(initial);
                              setEvalError("");
                              setRegradeConfirmOpen(false);
                              setCorrectionReason("");
                              setEvalAttempt(att);
                            }}
                            className={`whitespace-nowrap px-3 py-1.5 rounded-lg text-sm font-semibold cursor-pointer transition ${
                              att.is_fully_evaluated
                                ? "bg-gray-700 hover:bg-gray-600 text-gray-200"
                                : "bg-amber-600 hover:bg-amber-700 text-white"
                            }`}
                          >
                            {att.is_fully_evaluated ? "View / Edit Marks" : "Evaluate Written"}
                          </button>
                        ) : (
                          <span className="text-sm text-gray-400">Auto-graded</span>
                        )}
                      </td>
                    </tr>
                    );
                  })}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-gray-400">
                        No student quiz attempts recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            ) : (
              /* Learning Resources Table */
              <table className="w-full text-left text-sm text-gray-300">
                <thead className="bg-gray-900/60 text-gray-400 uppercase font-semibold border-b border-gray-700">
                  <tr>
                    <th className="py-3 px-4">Title / Word</th>
                    <th className="py-3 px-4">Course</th>
                    <th className="py-3 px-4">Difficulty</th>
                    <th className="py-3 px-4">Topic / Category</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-gray-750">
                      <td className="py-3 px-4 font-semibold text-white">
                        {item.title || item.word}
                        {item.part_of_speech && (
                          <span className="text-gray-400 font-normal italic ml-1">({item.part_of_speech})</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {item.course_name ? (
                          <span className="inline-block px-2 py-0.5 rounded bg-blue-900/40 text-blue-300 border border-blue-700/60 text-sm font-semibold">
                            {item.course_name}
                          </span>
                        ) : (
                          <span className="text-amber-400 text-sm font-semibold">Unassigned</span>
                        )}
                      </td>
                       <td className="py-3 px-4 uppercase text-sm font-bold text-gray-300">
                         {item.difficulty}
                       </td>
                      <td className="py-3 px-4 text-gray-400">{item.topic || "—"}</td>
                      <td className="py-3 px-4">
                        <button
                          onClick={() => handleTogglePublish(item)}
                          className={`px-2 py-0.5 rounded text-sm font-bold cursor-pointer transition ${
                            item.is_published
                              ? "bg-emerald-900/50 text-emerald-300 border border-emerald-700"
                              : "bg-gray-700 text-gray-400 border border-gray-600"
                          }`}
                        >
                          {item.is_published ? "Published" : "Draft"}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          onClick={() => openEditModal(item)}
                          className="px-2.5 py-1 bg-gray-700 hover:bg-gray-600 text-gray-200 rounded font-semibold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(item)}
                          className="px-2.5 py-1 bg-red-900/40 hover:bg-red-800 text-red-300 rounded font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-gray-400">
                        No items created yet. Click "Add New Content" above to create one.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-gray-800 border border-gray-700 rounded-2xl shadow-2xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-gray-700">
              <h3 className="text-lg font-bold text-white">
                {editingItem ? `Edit ${activeTab}` : `Create New ${activeTab}`}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-gray-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

              <form onSubmit={handleFormSubmit} noValidate className="space-y-4 mt-4 text-base text-gray-300">
               {formError && (
                <div className="p-3 bg-red-950/60 border border-red-700 text-red-200 rounded-lg text-sm font-medium">
                  {formError}
                </div>
              )}

              {/* Course Association */}
              <div>
                <label htmlFor="admin-learning-course-select" className="block text-sm font-semibold text-gray-400 mb-1">
                  Associated Course *
                </label>
                {coursesError ? (
                   <div className="p-2.5 bg-red-950/40 border border-red-800 rounded-lg text-sm text-red-300 flex items-center justify-between gap-2">
                    <span>{coursesError}</span>
                       <button
                       type="button"
                       onClick={fetchActiveCourses}
                       className="px-2 py-1 bg-red-800/60 hover:bg-red-700 text-white rounded text-sm font-semibold cursor-pointer"
                       >
                       Retry
                     </button>
                  </div>
                ) : (
                  <select
                    id="admin-learning-course-select"
                    required
                    disabled={coursesLoading}
                    value={formData.course || ""}
                    onChange={(e) => {
                      setFormData({ ...formData, course: e.target.value });
                      if (formError) setFormError("");
                    }}
                    className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  >
                    <option value="">
                      {coursesLoading ? "Loading active courses..." : "-- Select an active course --"}
                    </option>
                    {activeCourses.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Common Title/Word */}
              {activeTab === "vocabulary" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-400 mb-1">Vocabulary Word *</label>
                    <input
                      type="text"
                      required
                      value={formData.word || ""}
                      onChange={(e) => setFormData({ ...formData, word: e.target.value })}
                      className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-400 mb-1">Pronunciation / Phonetic</label>
                    <input
                      type="text"
                      placeholder="e.g. /əˈkædəmi/"
                      value={formData.pronunciation || formData.phonetic || ""}
                      onChange={(e) => setFormData({ ...formData, pronunciation: e.target.value, phonetic: e.target.value })}
                      className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-semibold text-gray-400 mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={formData.title || ""}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white"
                  />
                </div>
              )}

              {/* Difficulty & Topic / Part of speech */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-400 mb-1">Difficulty Level</label>
                  <select
                    value={formData.difficulty || "beginner"}
                    onChange={(e) => setFormData({ ...formData, difficulty: e.target.value })}
                    className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>

                {activeTab === "vocabulary" ? (
                  <div>
                    <label className="block text-sm font-semibold text-gray-400 mb-1">Part of Speech</label>
                    <input
                      type="text"
                      placeholder="e.g. noun, verb, adjective"
                      value={formData.part_of_speech || ""}
                      onChange={(e) => setFormData({ ...formData, part_of_speech: e.target.value })}
                      className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-sm font-semibold text-gray-400 mb-1">Topic</label>
                    <input
                      type="text"
                      placeholder="e.g. Tenses, Prepositions, Travel"
                      value={formData.topic || ""}
                      onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                      className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white"
                    />
                  </div>
                )}
              </div>

              {/* Quiz specific fields */}
              {activeTab === "quizzes" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-400 mb-1">Pass Percentage (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={formData.pass_percentage || 70}
                      onChange={(e) => setFormData({ ...formData, pass_percentage: parseInt(e.target.value) || 0 })}
                      className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-400 mb-1">Time Limit (minutes, 0 = untimed)</label>
                    <input
                      type="number"
                      min={0}
                      value={formData.time_limit_minutes || 0}
                      onChange={(e) => setFormData({ ...formData, time_limit_minutes: parseInt(e.target.value) || 0 })}
                      className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white"
                    />
                  </div>
                </div>
              )}

              {/* Vocabulary Definition */}
              {activeTab === "vocabulary" && (
                <div>
                  <label className="block text-sm font-semibold text-gray-400 mb-1">Definition *</label>
                  <textarea
                    rows={2}
                    required
                    value={formData.definition || ""}
                    onChange={(e) => setFormData({ ...formData, definition: e.target.value })}
                    className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white"
                  />
                </div>
              )}

              {/* Grammar Content / Reading Passage */}
              {(activeTab === "grammar" || activeTab === "reading") && (
                <div>
                  <label className="block text-sm font-semibold text-gray-400 mb-1">
                    {activeTab === "grammar" ? "Lesson Explanation & Rules *" : "Reading Passage *"}
                  </label>
                  <textarea
                    rows={6}
                    required
                    value={activeTab === "grammar" ? (formData.explanation || formData.content || "") : (formData.passage || "")}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        [activeTab === "grammar" ? "explanation" : "passage"]: e.target.value,
                        content: e.target.value,
                      })
                    }
                    className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white font-mono text-xs"
                  />
                </div>
              )}

              {/* Listening Audio Upload & Transcript */}
              {activeTab === "listening" && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-400 mb-1">
                      Audio File (MP3, WAV, AAC, OGG up to 25MB)
                    </label>
                    <input
                      type="file"
                      accept="audio/*"
                      onChange={(e) => setAudioFile(e.target.files[0])}
                       className="w-full text-sm text-gray-400 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-400 mb-1">Audio Description / Transcript (Optional)</label>
                    <textarea
                      rows={4}
                      value={formData.description || formData.transcript || ""}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value, transcript: e.target.value })}
                       className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white text-sm"
                    />
                  </div>
                </div>
              )}

              {/* JSON structured fields */}
              {activeTab === "grammar" && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-semibold text-gray-400 mb-1">Examples (JSON Array)</label>
                    <textarea
                      rows={3}
                      value={formData.examples || "[]"}
                      onChange={(e) => setFormData({ ...formData, examples: e.target.value })}
                      className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-400 mb-1">Practice Exercises (JSON Array)</label>
                    <textarea
                      rows={3}
                      value={formData.exercises || "[]"}
                      onChange={(e) => setFormData({ ...formData, exercises: e.target.value })}
                      className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white font-mono text-sm"
                    />
                  </div>
                </div>
              )}

              {(activeTab === "reading" || activeTab === "listening" || activeTab === "quizzes") && (
                <div>
                  <label className="block text-sm font-semibold text-gray-400 mb-1">Questions (JSON Array)</label>
                  <textarea
                    rows={6}
                    value={formData.questions || "[]"}
                    onChange={(e) => setFormData({ ...formData, questions: e.target.value })}
                    className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white font-mono text-xs"
                  />
                </div>
              )}

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="is_published"
                  checked={formData.is_published ?? true}
                  onChange={(e) => setFormData({ ...formData, is_published: e.target.checked })}
                  className="rounded text-blue-600 focus:ring-blue-500 bg-gray-900 border-gray-700"
                />
                 <label htmlFor="is_published" className="text-sm font-semibold text-gray-300">
                  Published (Visible to students)
                </label>
              </div>

              <div className="pt-4 border-t border-gray-700 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 font-semibold rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || coursesLoading || !!coursesError}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? "Saving..." : "Save Content"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Written Quiz Answer Evaluation Modal */}
      {evalAttempt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-gray-800 border border-gray-700 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-5 border-b border-gray-700 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-white">Evaluate Written Answers</h2>
                <p className="text-sm text-gray-400 mt-0.5">
                  {evalAttempt.student_name} • {evalAttempt.quiz_title} (MCQ: {evalAttempt.auto_graded_score ?? 0}/{evalAttempt.total_auto_marks ?? 0})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEvalAttempt(null)}
                className="text-gray-400 hover:text-white cursor-pointer"
                aria-label="Close evaluation modal"
              >
                <i className="bi bi-x-lg text-lg"></i>
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setEvalError("");

                const hasAlreadyEvaluated = Object.values(evalAttempt.written_answers || {}).some(
                  (w) => w && w.status === "evaluated"
                );
                if (hasAlreadyEvaluated && !regradeConfirmOpen) {
                  setRegradeConfirmOpen(true);
                  return;
                }
                if (hasAlreadyEvaluated && !correctionReason.trim()) {
                  setEvalError("Please provide a correction reason before replacing existing marks.");
                  return;
                }

                setEvalSubmitting(true);
                try {
                  const csrf = await getCsrfToken();
                  const payload = { evaluations: evalInputs };
                  if (hasAlreadyEvaluated) {
                    payload.confirm_regrade = true;
                    payload.correction_reason = correctionReason.trim();
                  }
                  const res = await fetch(resolveApiUrl(`/api/admin/learning/quiz-attempts/${evalAttempt.id}/evaluate/`), {
                    method: "PATCH",
                    credentials: "include",
                    headers: {
                      "Content-Type": "application/json",
                      "X-CSRFToken": csrf,
                    },
                    body: JSON.stringify(payload),
                  });
                  const data = await res.json().catch(() => ({}));
                  if (res.status === 409) {
                    setRegradeConfirmOpen(true);
                    throw new Error(data.detail || "Explicit confirmation and correction reason required to overwrite evaluated answers.");
                  }
                  if (!res.ok) {
                    throw new Error(data.detail || "Failed to save written evaluation.");
                  }
                  setEvalAttempt(null);
                  setRegradeConfirmOpen(false);
                  setCorrectionReason("");
                  setFeedback({ text: `Saved written evaluation for ${evalAttempt.student_name}.`, isError: false });
                  fetchItems();
                } catch (err) {
                  setEvalError(err.message || "Unable to save evaluation.");
                } finally {
                  setEvalSubmitting(false);
                }
              }}
              className="p-5 space-y-5"
            >
              {evalError && (
                <div className="p-3 bg-red-900/40 border border-red-700 text-red-200 rounded-lg text-sm">
                  {evalError}
                </div>
              )}

              {Object.entries(evalAttempt.written_answers || {}).map(([qid, w], idx) => (
                <div key={qid} className="p-4 rounded-xl bg-gray-900/70 border border-gray-700 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold uppercase tracking-wider text-blue-400">
                      Written Question {idx + 1} (ID: {qid})
                    </span>
                    <span className="text-sm font-semibold text-gray-300">
                      Max Marks: {w.max_marks}
                    </span>
                  </div>
                  <p className="text-base font-semibold text-white">{w.prompt}</p>
                  <div className="p-3 rounded-lg bg-gray-800 border border-gray-700 text-sm text-gray-200 whitespace-pre-wrap">
                    {w.student_answer || <span className="italic text-gray-400">No answer submitted</span>}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-sm font-semibold text-gray-300 mb-1">
                        Marks Awarded (0–{w.max_marks}) *
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={w.max_marks}
                        required
                        value={evalInputs[qid]?.marks_awarded ?? ""}
                        onChange={(e) =>
                          setEvalInputs((prev) => ({
                            ...prev,
                            [qid]: { ...prev[qid], marks_awarded: e.target.value },
                          }))
                        }
                        className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white text-sm"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-semibold text-gray-300 mb-1">
                        Written Feedback
                      </label>
                      <input
                        type="text"
                        maxLength={500}
                        placeholder="Constructive feedback for the student..."
                        value={evalInputs[qid]?.feedback ?? ""}
                        onChange={(e) =>
                          setEvalInputs((prev) => ({
                            ...prev,
                            [qid]: { ...prev[qid], feedback: e.target.value },
                          }))
                        }
                        className="w-full bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-white text-sm"
                      />
                    </div>
                  </div>
                </div>
              ))}

              {regradeConfirmOpen && (
                <div className="p-4 rounded-xl bg-amber-950/60 border border-amber-700 space-y-3">
                  <div className="text-sm font-bold text-amber-300">
                    Confirm Re-Evaluation &amp; Replacement
                  </div>
                  <p className="text-sm text-amber-100">
                    One or more written answers have already been evaluated. Proceeding will replace the existing marks and feedback and record this change in the audit log.
                  </p>
                  <div>
                    <label className="block text-sm font-semibold text-amber-200 mb-1">
                      Correction Reason *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={500}
                      placeholder="Explain why the existing marks/feedback are being updated..."
                      value={correctionReason}
                      onChange={(e) => setCorrectionReason(e.target.value)}
                      className="w-full bg-gray-900 border border-amber-700 rounded-lg p-2.5 text-white text-sm"
                    />
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-gray-700 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setEvalAttempt(null);
                    setRegradeConfirmOpen(false);
                    setCorrectionReason("");
                  }}
                  className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={evalSubmitting}
                  className={`px-5 py-2 text-white text-sm font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer ${
                    regradeConfirmOpen ? "bg-amber-600 hover:bg-amber-700" : "bg-emerald-600 hover:bg-emerald-700"
                  }`}
                >
                  {evalSubmitting
                    ? "Saving Evaluation..."
                    : regradeConfirmOpen
                    ? "Confirm & Replace Marks"
                    : "Save Evaluation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
