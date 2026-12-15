import React, { useState, useEffect } from "react";
import { contactEnquirySchema, validateForm } from "../../schemas";
import { apiPost } from "../../services/apiClient";

const STORAGE_KEY = "ewa_welcome_enquiry_dismissed";

export default function WelcomeEnquiryModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [contact, setContact] = useState({
    full_name: "",
    email: "",
    phone: "",
    message: "",
  });
  const [state, setState] = useState({
    loading: false,
    message: "",
    error: false,
    sent: false,
  });

  useEffect(() => {
    try {
      if (sessionStorage.getItem(STORAGE_KEY) === "1") return;
    } catch {
      // Ignore storage access errors
    }

    // Do not interrupt visitors who are already interacting with the page
    // (e.g. filling the review/feedback form): an auto-opened full-screen
    // modal would swallow their next click.
    const interacted = { current: false };
    const markInteracted = () => {
      interacted.current = true;
    };
    const events = ["pointerdown", "keydown", "wheel", "touchmove", "scroll"];
    events.forEach((event) => window.addEventListener(event, markInteracted, { passive: true }));

    const timer = setTimeout(() => {
      if (!interacted.current) {
        setIsOpen(true);
      }
    }, 800);

    return () => {
      clearTimeout(timer);
      events.forEach((event) => window.removeEventListener(event, markInteracted));
    };
  }, []);

  const handleClose = () => {
    setIsOpen(false);
    try {
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // Ignore storage access errors
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) {
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  const update = (e) =>
    setContact((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const validation = validateForm(contactEnquirySchema, contact);
    if (!validation.success) {
      setState({ loading: false, message: validation.error, error: true, sent: false });
      return;
    }

    setState({ loading: true, message: "", error: false, sent: false });
    try {
      await apiPost("/api/contact/", validation.data);
      setContact({ full_name: "", email: "", phone: "", message: "" });
      setState({
        loading: false,
        message: "Thank you! Your message has been sent. We will contact you shortly.",
        error: false,
        sent: true,
      });
    } catch (err) {
      setState({
        loading: false,
        message: err.message || "Could not submit your message.",
        error: true,
        sent: false,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-enquiry-title"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close enquiry dialog"
          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-gray-700 shadow-md flex items-center justify-center transition cursor-pointer"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="relative h-40 sm:h-44 w-full bg-blue-950 overflow-hidden">
          <img
            src="/images/welcome-academy.jpg"
            alt="Students learning at English World Academy"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-blue-950/65 via-transparent to-transparent" />
          <span className="absolute bottom-2.5 left-4 text-xs font-bold uppercase tracking-wider text-white bg-blue-600/90 px-2.5 py-0.5 rounded-full shadow-sm">
            English World Academy
          </span>
        </div>

        <div className="p-5 sm:p-6">
          <div className="mb-3">
            <span className="inline-block text-sm font-bold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full mb-1.5">
              Quick Enquiry
            </span>
            <h3 id="welcome-enquiry-title" className="text-lg font-bold text-gray-900">
              Send Us a Message
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Ask about spoken English courses, timings, or batch info.
            </p>
          </div>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Full Name</label>
            <input
              name="full_name"
              value={contact.full_name}
              onChange={update}
              required
              maxLength={100}
              placeholder="Enter your full name"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Email Address</label>
              <input
                type="email"
                name="email"
                value={contact.email}
                onChange={update}
                required
                placeholder="you@example.com"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Phone Number</label>
              <input
                type="tel"
                name="phone"
                value={contact.phone}
                onChange={update}
                required
                maxLength={15}
                placeholder="+91 96066 12772"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Your Message</label>
            <textarea
              name="message"
              rows={3}
              value={contact.message}
              onChange={update}
              required
              placeholder="Ask about spoken English courses, timings, fee details..."
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          {state.message && (
            <div
              className={`p-2.5 rounded-md text-xs font-medium ${
                state.error
                  ? "bg-red-50 text-red-700 border border-red-200"
                  : "bg-green-50 text-green-700 border border-green-200"
              }`}
              role="status"
            >
              {state.message}
            </div>
          )}

          <button
            type="submit"
            disabled={state.loading}
            className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-md shadow transition disabled:opacity-60 cursor-pointer"
          >
            {state.loading ? "Sending Message..." : "Send Message"}
          </button>
        </form>

        <div className="mt-3 pt-3 border-t border-gray-100 grid grid-cols-2 gap-2.5">
          <a
            href="tel:+919606612772"
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold transition"
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
            </svg>
            Call Now
          </a>
          <a
            href="https://wa.me/919606612772?text=Hello%20English%20World%20Academy,%20I%20would%20like%20to%20know%20about%20courses,%20timings,%20and%20fee%20details."
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
          >
            <i className="bi bi-whatsapp text-sm"></i>
            WhatsApp
          </a>
        </div>
        </div>
      </div>
    </div>
  );
}
