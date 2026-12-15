import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { apiPost } from "../../services/apiClient";

const MAX_LENGTH = 500;

const INITIAL_MESSAGE = {
  id: "welcome",
  role: "assistant",
  text: "Hello! Ask me about English World Academy's public courses, published FAQs, or recent announcements.",
  showContactLink: false,
  showCoursesLink: false,
};

export default function AcademyAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const endRef = useRef(null);

  useEffect(() => {
    if (isOpen && endRef.current) {
      endRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading, isOpen]);

  const handleReset = () => {
    if (loading) return;
    setMessages([INITIAL_MESSAGE]);
    setInput("");
    setErrorMsg("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    const trimmed = input.trim();
    if (!trimmed) {
      setErrorMsg("Please enter a question before sending.");
      return;
    }
    if (trimmed.length > MAX_LENGTH) {
      setErrorMsg(`Message must not exceed ${MAX_LENGTH} characters.`);
      return;
    }

    setErrorMsg("");
    const userMsg = {
      id: `user-${Date.now()}`,
      role: "user",
      text: trimmed,
      showContactLink: false,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const data = await apiPost("/api/assistant/chat/", { message: trimmed });
      const needsContact =
        data?.source === "fallback" || data?.source === "policy_boundary";
      const needsCoursesLink = data?.source === "course" || data?.source === "course_list";
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          text:
            typeof data?.reply === "string" && data.reply.trim()
              ? data.reply
              : "Please visit our Contact page for assistance.",
          showContactLink: needsContact,
          showCoursesLink: needsCoursesLink,
        },
      ]);
    } catch (err) {
      console.error("Academy Assistant request failed:", err);
      const status = err?.status;
      let fallbackText =
        "The Academy Assistant is temporarily unavailable right now. Please visit our Contact page to reach our team directly.";
      if (status === 503) {
        fallbackText =
          "The Academy Assistant is currently disabled. Please visit our Contact page to reach our team directly.";
      } else if (status === 429) {
        fallbackText =
          "You have reached the message limit for now. Please try again later or visit our Contact page.";
      } else if (status === 400 && err?.message) {
        fallbackText = err.message;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-err-${Date.now()}`,
          role: "assistant",
          text: fallbackText,
          showContactLink: status !== 400,
          showCoursesLink: false,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Toggle Button (Bottom-Left to avoid WhatsApp/Call buttons on Bottom-Right) */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="ewa-assistant-panel"
        aria-label={isOpen ? "Close Academy Assistant" : "Open Academy Assistant"}
        className="fixed bottom-6 left-4 sm:left-6 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-blue-800 hover:bg-blue-900 text-white font-bold text-sm shadow-xl border border-blue-700 transition cursor-pointer"
      >
        <i className={`bi ${isOpen ? "bi-x-lg" : "bi-chat-dots-fill"} text-base`} aria-hidden="true"></i>
        <span className="hidden sm:inline">{isOpen ? "Close" : "Academy Help"}</span>
      </button>

      {/* Chat Panel */}
      {isOpen && (
        <section
          id="ewa-assistant-panel"
          role="dialog"
          aria-label="English World Academy Visitor Assistant"
          className="fixed bottom-20 left-4 right-4 sm:right-auto sm:left-6 sm:w-96 max-h-[75vh] z-40 bg-white rounded-2xl shadow-2xl border border-blue-200 flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-900 to-blue-700 text-white px-4 py-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white m-0 leading-tight">
                Academy Assistant
              </h2>
              <p className="text-sm text-blue-100 m-0">
                Courses, FAQs &amp; Visitor Support
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleReset}
                disabled={loading}
                title="Reset conversation"
                aria-label="Reset conversation"
                className="px-2 py-1 rounded-md text-xs font-semibold bg-white/15 hover:bg-white/25 text-white transition disabled:opacity-50 cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close assistant panel"
                className="w-7 h-7 rounded-md bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Messages List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70" role="log" aria-live="polite" aria-relevant="additions">
            {messages.length === 1 && (
              <div className="flex flex-wrap gap-2" aria-label="Suggested questions">
                {[
                  "Which courses do you offer?",
                  "Are classes offline or online?",
                  "What are your working hours?",
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => {
                      setInput(prompt);
                      setErrorMsg("");
                    }}
                    className="px-2.5 py-1.5 rounded-full border border-blue-200 bg-white text-xs font-semibold text-blue-800 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-line break-words ${
                    msg.role === "user"
                      ? "bg-blue-700 text-white rounded-br-xs"
                      : "bg-white text-slate-800 border border-blue-100 rounded-bl-xs shadow-xs"
                  }`}
                >
                  {msg.text}
                </div>
                {msg.showContactLink && (
                  <Link
                    to="/contact"
                    onClick={() => setIsOpen(false)}
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:text-blue-900 underline underline-offset-2"
                  >
                    Visit Contact Page →
                  </Link>
                )}
                {msg.showCoursesLink && (
                  <Link
                    to="/courses"
                    onClick={() => setIsOpen(false)}
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:text-blue-900 underline underline-offset-2"
                  >
                    Browse Public Courses →
                  </Link>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-start" role="status" aria-live="polite">
                <div className="px-3.5 py-2 rounded-2xl rounded-bl-xs bg-white border border-blue-100 text-xs font-medium text-slate-500 shadow-xs">
                  Checking academy information...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input Form */}
          <form onSubmit={handleSubmit} className="p-3 bg-white border-t border-blue-100 space-y-2">
            {errorMsg && (
              <p className="text-xs font-medium text-red-600 m-0" role="alert">
                {errorMsg}
              </p>
            )}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (errorMsg) setErrorMsg("");
                }}
                maxLength={MAX_LENGTH}
                disabled={loading}
                placeholder="Ask about courses, skills, or academy information..."
                aria-label="Ask the Academy Assistant"
                className="flex-1 min-w-0 px-3 py-2 text-sm border border-slate-300 rounded-xl text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none disabled:bg-slate-100"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-bold transition shrink-0 cursor-pointer"
              >
                {loading ? "..." : "Send"}
              </button>
            </div>
            <div className="flex items-center justify-between text-sm text-slate-400">
              <span>Plain-text visitor support</span>
              <span>{input.length}/{MAX_LENGTH}</span>
            </div>
          </form>
        </section>
      )}
    </>
  );
}
