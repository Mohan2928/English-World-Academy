import React, { useState, useEffect, useCallback } from "react";
import { getCsrfToken } from "../../context/AuthContext";

export default function OnlineLearningHub() {
  const [learningTab, setLearningTab] = useState("grammar"); // grammar | vocabulary | reading | listening | quizzes | progress
  const [courseFilter, setCourseFilter] = useState("all");
  const [approvedCourses, setApprovedCourses] = useState([]);
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [feedback, setFeedback] = useState({ text: "", isError: false });

  // Data states
  const [grammarLessons, setGrammarLessons] = useState([]);
  const [activeGrammar, setActiveGrammar] = useState(null);

  const [vocabularyWords, setVocabularyWords] = useState([]);
  const [activeVocabWord, setActiveVocabWord] = useState(null);

  const [readingPassages, setReadingPassages] = useState([]);
  const [activeReading, setActiveReading] = useState(null);
  const [readingAnswers, setReadingAnswers] = useState({});
  const [readingSubmitted, setReadingSubmitted] = useState(false);

  const [listeningLessons, setListeningLessons] = useState([]);
  const [activeListening, setActiveListening] = useState(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [listeningAnswers, setListeningAnswers] = useState({});

  const [quizzes, setQuizzes] = useState([]);
  const [activeQuiz, setActiveQuiz] = useState(null); // Full quiz being taken
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizTimer, setQuizTimer] = useState(0);
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [quizResult, setQuizResult] = useState(null);

  const [progressData, setProgressData] = useState({
    stats: {
      grammar_completed: 0,
      vocabulary_completed: 0,
      reading_completed: 0,
      listening_completed: 0,
      total_quiz_attempts: 0,
      quizzes_passed: 0,
      total_activities: 0,
    },
    attempts: [],
    recent_activities: [],
  });
  const [selectedAttempt, setSelectedAttempt] = useState(null);

  // Load student's approved courses for filtering
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/students/enrollments/", { credentials: "include" });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && Array.isArray(data)) {
          setApprovedCourses(
            data
              .filter((e) => e.status === "approved" && e.course)
              .map((e) => ({ id: e.course, name: e.course_name || `Course #${e.course}` }))
          );
        }
      } catch {
        // Ignore; backend still enforces approved course access
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch data based on active tab
  const fetchTabData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    const params = new URLSearchParams();
    if (difficultyFilter !== "all") params.set("difficulty", difficultyFilter);
    if (courseFilter !== "all") params.set("course", courseFilter);
    const qs = params.toString() ? `?${params.toString()}` : "";

    try {
      if (learningTab === "grammar") {
        const res = await fetch(`/api/learning/grammar/${qs}`, { credentials: "include" });
        if (res.ok) setGrammarLessons(await res.json());
      } else if (learningTab === "vocabulary") {
        const res = await fetch(`/api/learning/vocabulary/${qs}`, { credentials: "include" });
        if (res.ok) setVocabularyWords(await res.json());
      } else if (learningTab === "reading") {
        const res = await fetch(`/api/learning/reading/${qs}`, { credentials: "include" });
        if (res.ok) setReadingPassages(await res.json());
      } else if (learningTab === "listening") {
        const res = await fetch(`/api/learning/listening/${qs}`, { credentials: "include" });
        if (res.ok) setListeningLessons(await res.json());
      } else if (learningTab === "quizzes") {
        const res = await fetch(`/api/learning/quizzes/${qs}`, { credentials: "include" });
        if (res.ok) setQuizzes(await res.json());
      } else if (learningTab === "progress") {
        const res = await fetch("/api/learning/progress/", { credentials: "include" });
        if (res.ok) setProgressData(await res.json());
      }
    } catch {
      setErrorMsg("Failed to load learning resources. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [learningTab, difficultyFilter, courseFilter]);

  useEffect(() => {
    fetchTabData();
  }, [fetchTabData]);

  // Mark an activity as completed
  const handleMarkCompleted = async (activityType, activityId) => {
    try {
      const csrf = await getCsrfToken();
      const res = await fetch("/api/learning/progress/", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrf },
        body: JSON.stringify({ activity_type: activityType, activity_id: activityId }),
      });
      if (res.ok) {
        setFeedback({ text: "Great job! Activity progress recorded.", isError: false });
        setTimeout(() => setFeedback({ text: "", isError: false }), 4000);
      }
    } catch {
      setFeedback({ text: "Could not save progress.", isError: true });
    }
  };

  // Start Quiz
  const handleStartQuiz = async (quizId) => {
    setLoading(true);
    setQuizResult(null);
    setQuizAnswers({});
    try {
      const res = await fetch(`/api/learning/quizzes/${quizId}/`, { credentials: "include" });
      if (!res.ok) throw new Error("Could not load quiz details.");
      const data = await res.json();
      setActiveQuiz(data);
      if (data.time_limit_minutes > 0) {
        setQuizTimer(data.time_limit_minutes * 60);
      } else {
        setQuizTimer(0);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Quiz Timer countdown
  useEffect(() => {
    if (!activeQuiz || quizTimer <= 0) return;
    const interval = setInterval(() => {
      setQuizTimer((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          handleSubmitQuiz();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [activeQuiz, quizTimer]);

  // Submit Quiz
  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    setQuizSubmitting(true);
    try {
      const formattedAnswers = Object.entries(quizAnswers).map(([qId, ans]) => ({
        question_id: qId,
        student_answer: ans,
      }));

      const csrf = await getCsrfToken();
      const res = await fetch(`/api/learning/quizzes/${activeQuiz.id}/submit/`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrf },
        body: JSON.stringify({ answers: formattedAnswers }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to submit quiz.");
      }

      const result = await res.json();
      setQuizResult(result);
    } catch (err) {
      setFeedback({ text: err.message, isError: true });
    } finally {
      setQuizSubmitting(false);
    }
  };

  const getDifficultyBadge = (level) => {
    switch (level?.toLowerCase()) {
      case "beginner":
        return <span className="px-2 py-0.5 rounded text-sm font-semibold bg-emerald-100 text-emerald-800">Beginner</span>;
      case "intermediate":
        return <span className="px-2 py-0.5 rounded text-sm font-semibold bg-amber-100 text-amber-800">Intermediate</span>;
      case "advanced":
        return <span className="px-2 py-0.5 rounded text-sm font-semibold bg-purple-100 text-purple-800">Advanced</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-sm font-semibold bg-gray-100 text-gray-700">{level || "All"}</span>;
    }
  };

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins}:${s < 10 ? "0" : ""}${s}`;
  };

  return (
    <div className="space-y-6">
      {/* Subnav Pills */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2 text-sm">
            {[
              { id: "grammar", label: "Grammar Lessons", icon: "bi-book" },
              { id: "vocabulary", label: "Vocabulary", icon: "bi-translate" },
              { id: "reading", label: "Reading Comprehension", icon: "bi-file-text" },
              { id: "listening", label: "Listening Comprehension", icon: "bi-headphones" },
              { id: "quizzes", label: "Quizzes & Assessments", icon: "bi-patch-check" },
              { id: "progress", label: "My Learning Progress", icon: "bi-graph-up-arrow" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setLearningTab(tab.id);
                  setActiveGrammar(null);
                  setActiveVocabWord(null);
                  setActiveReading(null);
                  setActiveListening(null);
                  setActiveQuiz(null);
                  setQuizResult(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold transition cursor-pointer ${
                  learningTab === tab.id
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                <i className={`bi ${tab.icon}`}></i> {tab.label}
              </button>
            ))}
          </div>

          {/* Course, Difficulty & Search Filter (when not in progress view) */}
          {learningTab !== "progress" && !activeQuiz && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
                aria-label="Filter by approved course"
                className="text-sm bg-gray-50 border border-gray-300 rounded-lg px-2.5 py-1.5 font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500 max-w-[200px]"
              >
                <option value="all">All Approved Courses</option>
                {approvedCourses.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value)}
                aria-label="Filter by difficulty"
                className="text-sm bg-gray-50 border border-gray-300 rounded-lg px-2.5 py-1.5 font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="all">All Difficulties</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>

              <input
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="text-sm bg-gray-50 border border-gray-300 rounded-lg px-2.5 py-1.5 font-medium text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500 w-32 sm:w-44"
              />
            </div>
          )}
        </div>
      </div>

      {feedback.text && (
        <div
          className={`p-3 rounded-lg text-sm font-medium flex items-center justify-between ${
            feedback.isError ? "bg-red-50 text-red-700 border border-red-200" : "bg-emerald-50 text-emerald-800 border border-emerald-200"
          }`}
        >
          <span>{feedback.text}</span>
          <button onClick={() => setFeedback({ text: "", isError: false })} className="text-sm font-bold underline">
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-red-50 text-red-700 border border-red-200 rounded-xl flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={fetchTabData} className="text-sm font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {loading && !activeQuiz && (
        <div className="text-center py-12">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
          <p className="text-sm text-gray-500 font-medium">Loading lessons & practice materials...</p>
        </div>
      )}

      {/* 1. GRAMMAR TAB */}
      {learningTab === "grammar" && !loading && (
        <div>
          {activeGrammar ? (
            <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-sm border border-gray-200 space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                <button
                  onClick={() => setActiveGrammar(null)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-blue-600 cursor-pointer"
                >
                  <i className="bi bi-arrow-left"></i> Back to Lessons
                </button>
                <div className="flex items-center gap-2">
                  {getDifficultyBadge(activeGrammar.difficulty)}
                  <span className="text-sm text-gray-500 font-medium">{activeGrammar.topic}</span>
                </div>
              </div>

              <div>
                <h2 className="text-2xl font-bold text-gray-900">{activeGrammar.title}</h2>
                <p className="text-sm text-gray-400 mt-1">Topic: {activeGrammar.topic}</p>
              </div>

              {/* Lesson Content / Explanation */}
              <div className="prose max-w-none text-gray-700 leading-relaxed whitespace-pre-wrap bg-gray-50 p-5 rounded-xl border border-gray-200">
                {activeGrammar.explanation || activeGrammar.content}
              </div>

              {/* Examples Section */}
              {activeGrammar.examples && activeGrammar.examples.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                    <i className="bi bi-lightbulb-fill text-amber-500"></i> Examples & Usage
                  </h3>
                  <div className="grid gap-2">
                    {activeGrammar.examples.map((ex, idx) => (
                      <div key={idx} className="p-3 bg-blue-50/70 border-l-4 border-blue-600 rounded-r-lg text-sm text-gray-800 font-medium">
                        {typeof ex === "string" ? ex : ex.sentence || JSON.stringify(ex)}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Exercises Section */}
              {activeGrammar.exercises && activeGrammar.exercises.length > 0 && (
                <div className="space-y-4 pt-4 border-t border-gray-200">
                  <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                    <i className="bi bi-pencil-square text-blue-600"></i> Practice Exercises
                  </h3>
                  <div className="space-y-3">
                    {activeGrammar.exercises.map((exercise, idx) => (
                      <div key={idx} className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                        <p className="text-sm font-semibold text-gray-900 mb-2">
                          Q{idx + 1}. {exercise.question || exercise.prompt || "Complete the sentence"}
                        </p>
                        {exercise.options && (
                          <div className="flex flex-wrap gap-2 mt-2">
                            {exercise.options.map((opt, optIdx) => (
                              <span key={optIdx} className="px-3 py-1 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700">
                                {opt}
                              </span>
                            ))}
                          </div>
                        )}
                        {exercise.answer && (
                          <details className="mt-2 text-sm text-blue-700 font-semibold cursor-pointer">
                            <summary>Check Answer</summary>
                            <p className="mt-1 p-2 bg-blue-50 rounded border border-blue-200 text-gray-800 font-normal">
                              Correct answer: <strong className="text-blue-900">{exercise.answer}</strong>
                              {exercise.explanation && <span> — {exercise.explanation}</span>}
                            </p>
                          </details>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-6 border-t border-gray-200 flex items-center justify-between">
                <button
                  onClick={() => setActiveGrammar(null)}
                  className="px-4 py-2 text-sm font-semibold text-gray-600 hover:text-gray-900"
                >
                  Close Lesson
                </button>
                <button
                  onClick={() => handleMarkCompleted("grammar", activeGrammar.id)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-sm transition cursor-pointer"
                >
                  <i className="bi bi-check2-circle text-base"></i> Mark as Completed
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {grammarLessons
                .filter(
                  (l) =>
                    !searchQuery ||
                    l.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    l.topic?.toLowerCase().includes(searchQuery.toLowerCase())
                )
                .map((lesson) => (
                  <div
                    key={lesson.id}
                    className="bg-white rounded-2xl p-5 border border-gray-200 hover:border-blue-300 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        {getDifficultyBadge(lesson.difficulty)}
                        <span className="text-sm font-semibold text-gray-400 uppercase tracking-wider">{lesson.topic}</span>
                      </div>
                      {lesson.course_name && (
                        <span className="inline-block mb-2 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-sm font-semibold">
                          {lesson.course_name}
                        </span>
                      )}
                      <h3 className="font-bold text-gray-900 text-lg leading-snug line-clamp-2">{lesson.title}</h3>
                      <p className="text-sm text-gray-500 mt-2 line-clamp-3 leading-relaxed">
                        {(lesson.explanation || lesson.content) ? (lesson.explanation || lesson.content).substring(0, 140) + "..." : "No preview available."}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between">
                      <span className="text-sm text-gray-400 font-medium">
                        {lesson.exercises?.length || 0} exercises
                      </span>
                      <button
                        onClick={() => setActiveGrammar(lesson)}
                        className="inline-flex items-center gap-1 text-sm font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
                      >
                        Study Lesson <i className="bi bi-arrow-right"></i>
                      </button>
                    </div>
                  </div>
                ))}
              {grammarLessons.length === 0 && (
                <div className="col-span-full py-12 text-center text-gray-500 bg-white rounded-2xl border border-gray-200">
                  <i className="bi bi-journal-x text-3xl text-gray-400 mb-2 block"></i>
                  <p className="text-sm font-semibold">No grammar lessons available yet.</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 2. VOCABULARY TAB */}
      {learningTab === "vocabulary" && !loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {vocabularyWords
            .filter(
              (w) =>
                !searchQuery ||
                w.word?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                w.topic?.toLowerCase().includes(searchQuery.toLowerCase())
            )
            .map((vocab) => (
              <div
                key={vocab.id}
                className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    {getDifficultyBadge(vocab.difficulty)}
                    <span className="text-sm font-semibold text-gray-400 uppercase">{vocab.topic}</span>
                  </div>
                  {vocab.course_name && (
                    <span className="inline-block mb-1.5 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-sm font-semibold">
                      {vocab.course_name}
                    </span>
                  )}

                  <div className="flex items-baseline gap-2 mt-1">
                    <h3 className="text-xl font-bold text-gray-900">{vocab.word}</h3>
                    {vocab.part_of_speech && (
                      <span className="text-sm italic text-gray-500 font-medium">({vocab.part_of_speech})</span>
                    )}
                  </div>

                  {(vocab.pronunciation || vocab.phonetic) && (
                    <p className="text-sm font-mono text-blue-600 mt-0.5">/{vocab.pronunciation || vocab.phonetic}/</p>
                  )}

                  <p className="text-sm text-gray-700 mt-3 font-medium leading-relaxed">{vocab.definition}</p>

                  {vocab.example_sentences && vocab.example_sentences.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-gray-100">
                      <p className="text-sm font-bold uppercase tracking-wider text-gray-400 mb-1">Example</p>
                      <p className="text-sm italic text-gray-600">
                        "{typeof vocab.example_sentences[0] === "string" ? vocab.example_sentences[0] : vocab.example_sentences[0]?.sentence}"
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                  <button
                    onClick={() => setActiveVocabWord(activeVocabWord?.id === vocab.id ? null : vocab)}
                    className="text-sm font-semibold text-gray-600 hover:text-blue-600 cursor-pointer"
                  >
                    {activeVocabWord?.id === vocab.id ? "Hide Details" : "View Practice"}
                  </button>
                  <button
                    onClick={() => handleMarkCompleted("vocabulary", vocab.id)}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg text-sm font-bold transition cursor-pointer"
                  >
                    <i className="bi bi-check2"></i> Mastered
                  </button>
                </div>

                {activeVocabWord?.id === vocab.id && vocab.practice_questions && vocab.practice_questions.length > 0 && (
                  <div className="mt-3 p-3 bg-gray-50 rounded-xl border border-gray-200 text-sm">
                    <p className="font-bold text-gray-800 mb-1">Practice Challenge:</p>
                    <p className="text-gray-700">{vocab.practice_questions[0].question || vocab.practice_questions[0].prompt}</p>
                    {vocab.practice_questions[0].answer && (
                      <details className="mt-1 cursor-pointer font-semibold text-blue-600">
                        <summary>Show Answer</summary>
                        <p className="mt-0.5 font-normal text-gray-800">{vocab.practice_questions[0].answer}</p>
                      </details>
                    )}
                  </div>
                )}
              </div>
            ))}
          {vocabularyWords.length === 0 && (
            <div className="col-span-full py-12 text-center text-gray-500 bg-white rounded-2xl border border-gray-200">
              <i className="bi bi-translate text-3xl text-gray-400 mb-2 block"></i>
              <p className="text-sm font-semibold">No vocabulary words available yet.</p>
            </div>
          )}
        </div>
      )}

      {/* 3. READING COMPREHENSION TAB */}
      {learningTab === "reading" && !loading && (
        <div>
          {activeReading ? (
            <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-sm border border-gray-200 space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                <button
                  onClick={() => {
                    setActiveReading(null);
                    setReadingAnswers({});
                    setReadingSubmitted(false);
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-blue-600 cursor-pointer"
                >
                  <i className="bi bi-arrow-left"></i> Back to Passages
                </button>
                <div className="flex items-center gap-2">
                  {getDifficultyBadge(activeReading.difficulty)}
                  <span className="text-sm text-gray-500 font-medium">{activeReading.word_count || 0} words</span>
                </div>
              </div>

              <div>
                <h2 className="text-2xl font-bold text-gray-900">{activeReading.title}</h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Passage Column */}
                <div className="p-6 bg-amber-50/40 border border-amber-100 rounded-2xl text-gray-800 text-sm leading-relaxed whitespace-pre-wrap max-h-[550px] overflow-y-auto">
                  <h4 className="text-sm font-bold uppercase tracking-wider text-amber-800 mb-3 flex items-center gap-1">
                    <i className="bi bi-book"></i> Reading Passage
                  </h4>
                  {activeReading.passage}
                </div>

                {/* Questions Column */}
                <div className="space-y-4 max-h-[550px] overflow-y-auto pr-2">
                  <h4 className="text-sm font-bold uppercase tracking-wider text-blue-800 mb-2 flex items-center gap-1">
                    <i className="bi bi-question-circle"></i> Comprehension Questions
                  </h4>

                  {activeReading.questions && activeReading.questions.map((q, idx) => (
                    <div key={idx} className="p-4 bg-gray-50 border border-gray-200 rounded-xl space-y-2">
                      <p className="text-sm font-bold text-gray-900">
                        {idx + 1}. {q.prompt || q.question}
                      </p>

                      {q.type === "mcq" || q.options ? (
                        <div className="space-y-1.5 mt-2">
                          {(q.options || []).map((opt, oIdx) => (
                            <label
                              key={oIdx}
                              className={`flex items-center gap-2 p-2 rounded-lg text-sm cursor-pointer border transition ${
                                readingAnswers[idx] === opt
                                  ? "bg-blue-50 border-blue-500 text-blue-900 font-semibold"
                                  : "bg-white border-gray-200 text-gray-700 hover:bg-gray-100"
                              }`}
                            >
                              <input
                                type="radio"
                                name={`q_${idx}`}
                                value={opt}
                                checked={readingAnswers[idx] === opt}
                                onChange={() => setReadingAnswers({ ...readingAnswers, [idx]: opt })}
                                className="text-blue-600 focus:ring-blue-500 h-3.5 w-3.5"
                              />
                              <span>{opt}</span>
                            </label>
                          ))}
                        </div>
                      ) : (
                        <textarea
                          rows={2}
                          placeholder="Type your answer here..."
                          value={readingAnswers[idx] || ""}
                          onChange={(e) => setReadingAnswers({ ...readingAnswers, [idx]: e.target.value })}
                          className="w-full text-sm p-2.5 bg-white border border-gray-300 rounded-lg text-gray-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      )}

                      {readingSubmitted && q.correct_answer && (
                        <div className="mt-2 text-sm p-2 bg-blue-50 border border-blue-200 rounded text-blue-900">
                          <strong>Correct Answer:</strong> {q.correct_answer}
                          {q.explanation && <p className="text-gray-700 mt-1">{q.explanation}</p>}
                        </div>
                      )}
                    </div>
                  ))}

                  <div className="pt-4 flex items-center justify-between">
                    <button
                      onClick={() => setReadingSubmitted(true)}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-bold transition cursor-pointer"
                    >
                      Check My Answers
                    </button>
                    <button
                      onClick={() => handleMarkCompleted("reading", activeReading.id)}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-bold transition cursor-pointer"
                    >
                      <i className="bi bi-check-lg mr-1"></i> Mark Completed
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {readingPassages
                .filter(
                  (r) =>
                    !searchQuery ||
                    r.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    r.passage?.toLowerCase().includes(searchQuery.toLowerCase())
                )
                .map((passage) => (
                  <div
                    key={passage.id}
                    className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        {getDifficultyBadge(passage.difficulty)}
                        <span className="text-sm text-gray-500 font-medium">{passage.word_count || 0} words</span>
                      </div>
                      {passage.course_name && (
                        <span className="inline-block mb-2 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-sm font-semibold">
                          {passage.course_name}
                        </span>
                      )}
                      <h3 className="font-bold text-gray-900 text-lg leading-snug line-clamp-2">{passage.title}</h3>
                      <p className="text-sm text-gray-500 mt-2 line-clamp-3 leading-relaxed">
                        {passage.passage?.substring(0, 150)}...
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between">
                      <span className="text-sm text-gray-400 font-medium">
                        {passage.questions?.length || 0} questions
                      </span>
                      <button
                        onClick={() => {
                          setActiveReading(passage);
                          setReadingAnswers({});
                          setReadingSubmitted(false);
                        }}
                        className="inline-flex items-center gap-1 text-sm font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
                      >
                        Read & Solve <i className="bi bi-arrow-right"></i>
                      </button>
                    </div>
                  </div>
                ))}
              {readingPassages.length === 0 && (
                <div className="col-span-full py-12 text-center text-gray-500 bg-white rounded-2xl border border-gray-200">
                  <i className="bi bi-file-earmark-text text-3xl text-gray-400 mb-2 block"></i>
                  <p className="text-sm font-semibold">No reading passages available yet.</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. LISTENING COMPREHENSION TAB */}
      {learningTab === "listening" && !loading && (
        <div>
          {activeListening ? (
            <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-sm border border-gray-200 space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                <button
                  onClick={() => {
                    setActiveListening(null);
                    setShowTranscript(false);
                    setListeningAnswers({});
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-blue-600 cursor-pointer"
                >
                  <i className="bi bi-arrow-left"></i> Back to Audio Lessons
                </button>
                <div className="flex items-center gap-2">
                  {getDifficultyBadge(activeListening.difficulty)}
                </div>
              </div>

              <div>
                <h2 className="text-2xl font-bold text-gray-900">{activeListening.title}</h2>
              </div>

              {/* Protected Audio Streaming Player */}
              <div className="p-6 bg-gradient-to-r from-blue-900 to-indigo-900 rounded-2xl text-white shadow-md space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-blue-500/30 flex items-center justify-center text-blue-200 text-2xl">
                      <i className="bi bi-soundwave"></i>
                    </div>
                    <div>
                      <p className="text-sm uppercase tracking-wider text-blue-300 font-bold">Audio Track</p>
                      <h4 className="text-base font-bold text-white">{activeListening.title}</h4>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowTranscript(!showTranscript)}
                    className="px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-sm font-semibold text-white transition cursor-pointer"
                  >
                    <i className="bi bi-file-text mr-1"></i> {showTranscript ? "Hide Transcript" : "Show Transcript"}
                  </button>
                </div>

                <div className="w-full">
                  <audio
                    controls
                    className="w-full rounded-lg"
                    src={`/api/learning/listening/${activeListening.id}/audio/`}
                  >
                    Your browser does not support the audio element.
                  </audio>
                </div>
              </div>

              {/* Optional Transcript / Description */}
              {showTranscript && (activeListening.description || activeListening.transcript) && (
                <div className="p-5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                  <h5 className="font-bold text-gray-900 mb-2 text-sm uppercase tracking-wider">Audio Transcript</h5>
                  {activeListening.description || activeListening.transcript}
                </div>
              )}

              {/* Listening Questions */}
              {activeListening.questions && activeListening.questions.length > 0 && (
                <div className="space-y-4 pt-4 border-t border-gray-200">
                  <h4 className="text-base font-bold text-gray-900">Comprehension Questions</h4>
                  <div className="space-y-3">
                    {activeListening.questions.map((q, idx) => (
                      <div key={idx} className="p-4 bg-gray-50 border border-gray-200 rounded-xl space-y-2">
                        <p className="text-sm font-bold text-gray-900">
                          {idx + 1}. {q.prompt || q.question}
                        </p>
                        {q.options ? (
                          <div className="space-y-1.5">
                            {q.options.map((opt, oIdx) => (
                              <label
                                key={oIdx}
                                className={`flex items-center gap-2 p-2 rounded-lg text-sm cursor-pointer border ${
                                  listeningAnswers[idx] === opt
                                    ? "bg-blue-50 border-blue-500 text-blue-900 font-semibold"
                                    : "bg-white border-gray-200 text-gray-700"
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`l_q_${idx}`}
                                  value={opt}
                                  checked={listeningAnswers[idx] === opt}
                                  onChange={() => setListeningAnswers({ ...listeningAnswers, [idx]: opt })}
                                  className="text-blue-600 focus:ring-blue-500 h-3.5 w-3.5"
                                />
                                <span>{opt}</span>
                              </label>
                            ))}
                          </div>
                        ) : (
                          <input
                            type="text"
                            placeholder="Your answer..."
                            value={listeningAnswers[idx] || ""}
                            onChange={(e) => setListeningAnswers({ ...listeningAnswers, [idx]: e.target.value })}
                            className="w-full text-sm p-2.5 bg-white border border-gray-300 rounded-lg text-gray-800"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-6 border-t border-gray-200 flex items-center justify-between">
                <button
                  onClick={() => setActiveListening(null)}
                  className="px-4 py-2 text-sm font-semibold text-gray-600 hover:text-gray-900"
                >
                  Close Lesson
                </button>
                <button
                  onClick={() => handleMarkCompleted("listening", activeListening.id)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-sm transition cursor-pointer"
                >
                  <i className="bi bi-check2-circle text-base"></i> Mark as Completed
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {listeningLessons
                .filter(
                  (l) =>
                    !searchQuery ||
                    l.title?.toLowerCase().includes(searchQuery.toLowerCase())
                )
                .map((item) => (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        {getDifficultyBadge(item.difficulty)}
                        <span className="text-sm text-blue-600 font-semibold flex items-center gap-1">
                          <i className="bi bi-volume-up-fill"></i> Audio Track
                        </span>
                      </div>
                      {item.course_name && (
                        <span className="inline-block mb-2 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-sm font-semibold">
                          {item.course_name}
                        </span>
                      )}
                      <h3 className="font-bold text-gray-900 text-lg leading-snug">{item.title}</h3>
                      <p className="text-sm text-gray-500 mt-2 line-clamp-2">
                        {(item.description || item.transcript) ? (item.description || item.transcript).substring(0, 100) + "..." : "Audio listening practice with questions."}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between">
                      <span className="text-sm text-gray-400 font-medium">
                        {item.questions?.length || 0} questions
                      </span>
                      <button
                        onClick={() => {
                          setActiveListening(item);
                          setShowTranscript(false);
                          setListeningAnswers({});
                        }}
                        className="inline-flex items-center gap-1 text-sm font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
                      >
                        Listen & Practice <i className="bi bi-arrow-right"></i>
                      </button>
                    </div>
                  </div>
                ))}
              {listeningLessons.length === 0 && (
                <div className="col-span-full py-12 text-center text-gray-500 bg-white rounded-2xl border border-gray-200">
                  <i className="bi bi-headphones text-3xl text-gray-400 mb-2 block"></i>
                  <p className="text-sm font-semibold">No listening audio lessons available yet.</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 5. QUIZZES & ASSESSMENTS TAB */}
      {learningTab === "quizzes" && !loading && (
        <div>
          {/* Active Quiz Taker / Result Modal */}
          {activeQuiz ? (
            <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-sm border border-gray-200 space-y-6">
              {quizResult ? (
                /* Quiz Result View */
                <div className="space-y-6">
                  <div
                    className={`p-6 rounded-2xl text-center space-y-3 ${
                      quizResult.passed ? "bg-emerald-50 border border-emerald-200" : "bg-red-50 border border-red-200"
                    }`}
                  >
                    <div
                      className={`w-16 h-16 rounded-full mx-auto flex items-center justify-center text-3xl ${
                        quizResult.passed ? "bg-emerald-600 text-white" : "bg-red-600 text-white"
                      }`}
                    >
                      <i className={`bi ${quizResult.passed ? "bi-check-lg" : "bi-x-lg"}`}></i>
                    </div>
                    <h2
                      className={`text-2xl font-bold ${
                        quizResult.passed ? "text-emerald-900" : "text-red-900"
                      }`}
                    >
                      {quizResult.passed ? "Congratulations! You Passed!" : "Assessment Incomplete"}
                    </h2>
                    <p className="text-sm text-gray-600">
                      Score: <strong className="text-gray-900">{quizResult.score} / {quizResult.total_marks}</strong> ({quizResult.percentage}%) • Required: {quizResult.pass_percentage}%
                    </p>
                  </div>

                  {/* Detailed question review */}
                  <div className="space-y-4 pt-4 border-t border-gray-200">
                    <h3 className="font-bold text-gray-900 text-lg">Question Review</h3>
                    <div className="space-y-3">
                      {quizResult.graded_answers && quizResult.graded_answers.map((ga, idx) => (
                        <div
                          key={idx}
                          className={`p-4 rounded-xl border ${
                            ga.is_correct === true
                              ? "bg-emerald-50/50 border-emerald-200"
                              : ga.is_correct === false
                              ? "bg-red-50/50 border-red-200"
                              : "bg-amber-50/50 border-amber-200"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm font-bold uppercase tracking-wider text-gray-500">
                              Question {idx + 1} ({ga.question_type || "mcq"})
                            </span>
                            <span className="text-sm font-bold">
                              {ga.is_correct === true && <span className="text-emerald-700">+{ga.marks_awarded} marks (Correct)</span>}
                              {ga.is_correct === false && <span className="text-red-700">0 marks (Incorrect)</span>}
                              {ga.is_correct === null && <span className="text-amber-700">Pending Evaluation</span>}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-gray-900">{ga.prompt}</p>
                          <div className="text-sm mt-2 space-y-1">
                            <p className="text-gray-700">
                              Your answer: <strong className="text-gray-900">{String(ga.student_answer || "None")}</strong>
                            </p>
                            {ga.correct_answer && (
                              <p className="text-emerald-700">
                                Correct answer: <strong>{String(ga.correct_answer)}</strong>
                              </p>
                            )}
                            {ga.explanation && (
                              <p className="text-gray-600 italic">Explanation: {ga.explanation}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 flex justify-end">
                    <button
                      onClick={() => {
                        setActiveQuiz(null);
                        setQuizResult(null);
                        fetchTabData();
                      }}
                      className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-xl cursor-pointer"
                    >
                      Return to Quizzes
                    </button>
                  </div>
                </div>
              ) : (
                /* Live Quiz Taker */
                <div className="space-y-6">
                  <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                    <div>
                      <h2 className="text-xl font-bold text-gray-900">{activeQuiz.title}</h2>
                      <p className="text-sm text-gray-500">
                        {activeQuiz.questions?.length || 0} Questions • Pass: {activeQuiz.pass_percentage}%
                      </p>
                    </div>
                    {quizTimer > 0 && (
                      <div className="px-3.5 py-1.5 bg-red-50 border border-red-200 text-red-700 font-mono font-bold rounded-lg text-sm flex items-center gap-1.5">
                        <i className="bi bi-stopwatch"></i> {formatTime(quizTimer)}
                      </div>
                    )}
                  </div>

                  {/* Question list */}
                  <div className="space-y-6">
                    {activeQuiz.questions && activeQuiz.questions.map((q, idx) => (
                      <div key={q.id || idx} className="p-5 bg-gray-50 rounded-xl border border-gray-200 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold uppercase tracking-wider text-blue-600">
                            Question {idx + 1}
                          </span>
                          <span className="text-sm font-semibold text-gray-400">
                            {q.marks || 1} {q.marks === 1 ? "mark" : "marks"}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-gray-900">{q.prompt || q.question}</p>

                        {q.options && q.options.length > 0 ? (
                          <div className="space-y-2 pt-1">
                            {q.options.map((opt, oIdx) => (
                              <label
                                key={oIdx}
                                className={`flex items-center gap-3 p-3 rounded-xl border text-sm font-medium cursor-pointer transition ${
                                  quizAnswers[q.id || idx] === opt
                                    ? "bg-blue-50 border-blue-500 text-blue-900 font-bold"
                                    : "bg-white border-gray-200 text-gray-700 hover:bg-gray-100"
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`quiz_q_${q.id || idx}`}
                                  value={opt}
                                  checked={quizAnswers[q.id || idx] === opt}
                                  onChange={() => setQuizAnswers({ ...quizAnswers, [q.id || idx]: opt })}
                                  className="text-blue-600 focus:ring-blue-500 h-4 w-4"
                                />
                                <span>{opt}</span>
                              </label>
                            ))}
                          </div>
                        ) : (
                          <textarea
                            rows={3}
                            placeholder="Write your answer clearly..."
                            value={quizAnswers[q.id || idx] || ""}
                            onChange={(e) => setQuizAnswers({ ...quizAnswers, [q.id || idx]: e.target.value })}
                            className="w-full text-sm p-3 bg-white border border-gray-300 rounded-xl text-gray-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="pt-4 border-t border-gray-200 flex items-center justify-between">
                    <button
                      onClick={() => setActiveQuiz(null)}
                      className="px-4 py-2 text-sm font-semibold text-gray-500 hover:text-gray-800"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSubmitQuiz}
                      disabled={quizSubmitting}
                      className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-xl shadow transition cursor-pointer disabled:opacity-50"
                    >
                      {quizSubmitting ? "Scoring Assessment..." : "Submit Assessment"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Quiz Catalog */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {quizzes
                .filter(
                  (q) =>
                    !searchQuery ||
                    q.title?.toLowerCase().includes(searchQuery.toLowerCase())
                )
                .map((quiz) => (
                  <div
                    key={quiz.id}
                    className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        {getDifficultyBadge(quiz.difficulty)}
                        <span className="text-sm font-semibold text-gray-400">
                          Pass: {quiz.pass_percentage}%
                        </span>
                      </div>
                      {quiz.course_name && (
                        <span className="inline-block mb-2 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-sm font-semibold">
                          {quiz.course_name}
                        </span>
                      )}
                      <h3 className="font-bold text-gray-900 text-lg leading-snug">{quiz.title}</h3>
                      <div className="mt-4 space-y-1.5 text-sm text-gray-600">
                        <div className="flex items-center gap-2">
                          <i className="bi bi-clock text-blue-600"></i>
                          <span>{quiz.time_limit_minutes > 0 ? `${quiz.time_limit_minutes} mins` : "No time limit"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <i className="bi bi-patch-question text-purple-600"></i>
                          <span>{quiz.question_count || quiz.questions?.length || 0} questions</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-end">
                      <button
                        onClick={() => handleStartQuiz(quiz.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-sm transition cursor-pointer"
                      >
                        <i className="bi bi-play-circle"></i> Start Assessment
                      </button>
                    </div>
                  </div>
                ))}
              {quizzes.length === 0 && (
                <div className="col-span-full py-12 text-center text-gray-500 bg-white rounded-2xl border border-gray-200">
                  <i className="bi bi-patch-question text-3xl text-gray-400 mb-2 block"></i>
                  <p className="text-sm font-semibold">No quizzes available at the moment.</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 6. MY LEARNING PROGRESS TAB */}
      {learningTab === "progress" && !loading && (
        <div className="space-y-6">
          {/* Summary Stats Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-gray-200 text-center shadow-sm">
              <p className="text-sm font-bold uppercase tracking-wider text-gray-400">Grammar</p>
              <p className="text-2xl font-bold text-blue-600 mt-1">{progressData.stats?.grammar_completed || 0}</p>
              <p className="text-sm text-gray-500">lessons completed</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200 text-center shadow-sm">
              <p className="text-sm font-bold uppercase tracking-wider text-gray-400">Vocabulary</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{progressData.stats?.vocabulary_completed || 0}</p>
              <p className="text-sm text-gray-500">words mastered</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200 text-center shadow-sm">
              <p className="text-sm font-bold uppercase tracking-wider text-gray-400">Reading</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">{progressData.stats?.reading_completed || 0}</p>
              <p className="text-sm text-gray-500">passages read</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200 text-center shadow-sm">
              <p className="text-sm font-bold uppercase tracking-wider text-gray-400">Listening</p>
              <p className="text-2xl font-bold text-indigo-600 mt-1">{progressData.stats?.listening_completed || 0}</p>
              <p className="text-sm text-gray-500">audios completed</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200 text-center shadow-sm">
              <p className="text-sm font-bold uppercase tracking-wider text-gray-400">Quiz Attempts</p>
              <p className="text-2xl font-bold text-purple-600 mt-1">{progressData.stats?.total_quiz_attempts || 0}</p>
              <p className="text-sm text-gray-500">assessments taken</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-gray-200 text-center shadow-sm">
              <p className="text-sm font-bold uppercase tracking-wider text-gray-400">Passed</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{progressData.stats?.quizzes_passed || 0}</p>
              <p className="text-sm text-gray-500">quizzes cleared</p>
            </div>
          </div>

          {/* Quiz Attempts History Table */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="p-5 border-b border-gray-200 flex items-center justify-between">
              <h3 className="font-bold text-gray-900 text-base">Quiz Assessment History</h3>
              <span className="text-sm text-gray-500 font-medium">
                {progressData.attempts?.length || 0} attempts recorded
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
                <thead className="bg-gray-50 text-gray-500 uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Quiz Title</th>
                    <th className="py-3 px-4">Score</th>
                    <th className="py-3 px-4">Percentage</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Date & Time</th>
                    <th className="py-3 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-700">
                  {progressData.attempts && progressData.attempts.map((att) => {
                    const rawScore = att.score ?? att.auto_graded_score;
                    const rawTotal = att.total_marks ?? att.total_auto_marks;
                    const scoreNum = rawScore != null ? Number(rawScore) : null;
                    const totalNum = rawTotal != null ? Number(rawTotal) : null;
                    const pct =
                      att.percentage != null
                        ? Number(att.percentage)
                        : scoreNum != null && totalNum != null && totalNum > 0
                        ? Math.round((scoreNum / totalNum) * 1000) / 10
                        : null;
                    const submittedVal = att.submitted_at || att.created_at;
                    const hasWritten =
                      att.has_written_answers ||
                      (att.written_answers && Object.keys(att.written_answers).length > 0);
                    const isPending = att.is_fully_evaluated === false;

                    return (
                      <tr key={att.id} className="hover:bg-gray-50/50">
                        <td className="py-3 px-4 font-semibold text-gray-900">
                          <div>{att.quiz_title || "Assessment Quiz"}</div>
                          {att.course_name && (
                            <span className="text-sm font-medium text-blue-600">{att.course_name}</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          {scoreNum != null && totalNum != null ? `${scoreNum} / ${totalNum}` : "—"}
                        </td>
                        <td className="py-3 px-4 font-bold">
                          {isPending ? "Pending" : pct != null ? `${pct}%` : "—"}
                        </td>
                        <td className="py-3 px-4">
                          {isPending ? (
                            <span className="px-2 py-0.5 rounded text-sm font-bold bg-amber-100 text-amber-800">
                              Pending Evaluation
                            </span>
                          ) : att.passed ? (
                            <span className="px-2 py-0.5 rounded text-sm font-bold bg-emerald-100 text-emerald-800">
                              Passed
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-sm font-bold bg-red-100 text-red-800">
                              Failed
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-gray-500">
                          {submittedVal ? new Date(submittedVal).toLocaleString() : "—"}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {hasWritten ? (
                            <button
                              type="button"
                              onClick={() => setSelectedAttempt(att)}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 cursor-pointer transition"
                            >
                              {isPending ? "View Answers" : "View Feedback"}
                            </button>
                          ) : (
                            <span className="text-xs text-gray-400">Auto-graded</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {(!progressData.attempts || progressData.attempts.length === 0) && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-gray-400">
                        No quiz attempts recorded yet. Take an assessment to track your score!
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Written Quiz Feedback Modal */}
      {selectedAttempt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-gray-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="p-5 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-gray-900">{selectedAttempt.quiz_title}</h3>
                <p className="text-sm text-gray-500 mt-0.5">
                  MCQ: {selectedAttempt.auto_graded_score ?? 0}/{selectedAttempt.total_auto_marks ?? 0} • Written:{" "}
                  {selectedAttempt.written_score ?? 0}/{selectedAttempt.total_written_marks ?? 0} • Total:{" "}
                  {selectedAttempt.score ?? 0}/{selectedAttempt.total_marks ?? 0}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAttempt(null)}
                className="text-gray-400 hover:text-gray-700 cursor-pointer"
                aria-label="Close feedback modal"
              >
                <i className="bi bi-x-lg text-lg"></i>
              </button>
            </div>
            <div className="p-5 space-y-4">
              {Object.entries(selectedAttempt.written_answers || {}).map(([qid, w], idx) => (
                <div key={qid} className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                      Written Question {idx + 1}
                    </span>
                    {w.status === "evaluated" ? (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                        {w.marks_awarded} / {w.max_marks} marks
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                        Pending Evaluation (Max {w.max_marks})
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-gray-900">{w.prompt}</p>
                  <div className="p-3 rounded-lg bg-white border border-gray-200 text-sm text-gray-700 whitespace-pre-wrap">
                    <strong className="block text-xs text-gray-500 mb-1">Your Answer:</strong>
                    {w.student_answer || <span className="italic text-gray-400">No answer submitted</span>}
                  </div>
                  {w.feedback && (
                    <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-900">
                      <strong className="block text-xs text-blue-700 mb-1">Instructor Feedback:</strong>
                      {w.feedback}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedAttempt(null)}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
