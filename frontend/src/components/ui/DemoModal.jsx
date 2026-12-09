import React, { useState, useEffect } from "react";
import { demoRequestSchema, validateForm } from "../../schemas";
import { apiPost } from "../../services/apiClient";

export default function DemoModal({ isOpen, onClose }) {
  const [formData, setFormData] = useState({
    full_name: "",
    phone: "",
    email: "",
    course: "Spoken English",
    batch: "Morning (9 AM - 12 PM)",
    notes: "",
  });

  const [status, setStatus] = useState({
    loading: false,
    success: false,
    error: "",
  });

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const validation = validateForm(demoRequestSchema, formData);
    if (!validation.success) {
      setStatus({ loading: false, success: false, error: validation.error });
      return;
    }

    setStatus({ loading: true, success: false, error: "" });

    try {
      const messageBody = `[FREE DEMO CLASS REQUEST]\n• Course: ${validation.data.course}\n• Preferred Batch: ${validation.data.batch}\n• Notes: ${validation.data.notes || "None"}`;

      await apiPost("/api/contact/", {
        full_name: validation.data.full_name,
        phone: validation.data.phone,
        email: validation.data.email,
        message: messageBody,
      });

      setStatus({ loading: false, success: true, error: "" });
    } catch (err) {
      setStatus({
        loading: false,
        success: false,
        error: err.message || "Could not connect to server.",
      });
    }
  };

  const handleReset = () => {
    setFormData({
      full_name: "",
      phone: "",
      email: "",
      course: "Spoken English",
      batch: "Morning (9 AM - 12 PM)",
      notes: "",
    });
    setStatus({ loading: false, success: false, error: "" });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 md:p-8 relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 p-2 rounded-full hover:bg-gray-100 transition cursor-pointer"
          aria-label="Close modal"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {status.success ? (
          <div className="text-center py-6">
            <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl font-bold">
              ✓
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Free Demo Class Booked!</h3>
            <p className="text-gray-600 mb-6">
              Thank you, <strong className="text-gray-800">{formData.full_name}</strong>. We have received your request for the{" "}
              <strong className="text-gray-800">{formData.course}</strong> demo. Our Dharwad academy counselor will contact you shortly on{" "}
              <strong className="text-gray-800">{formData.phone}</strong> to confirm your slot.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <a
                href={`https://wa.me/919606612772?text=${encodeURIComponent(
                  `Hi English World Academy, I just submitted a demo request for ${formData.course} (${formData.full_name}).`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition"
              >
                <i className="bi bi-whatsapp"></i> Chat on WhatsApp Now
              </a>
              <button
                type="button"
                onClick={handleReset}
                className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium rounded-lg transition cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-6">
              <span className="inline-block px-3 py-1 bg-blue-50 text-blue-700 text-xs font-semibold rounded-full uppercase tracking-wider mb-2">
                100% Free • No Obligation
              </span>
              <h2 className="text-2xl font-bold text-gray-900">Book Your Free Demo Class</h2>
              <p className="text-sm text-gray-600 mt-1">
                Experience our interactive teaching method at English World Academy, Dharwad.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  name="full_name"
                  value={formData.full_name}
                  onChange={handleChange}
                  required
                  placeholder="e.g. Anand Kulkarni"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number *</label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    required
                    placeholder="+91 96066 12772"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email Address *</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    placeholder="you@example.com"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Course Interested In</label>
                  <select
                    name="course"
                    value={formData.course}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm bg-white"
                  >
                    <option value="Spoken English">Spoken English</option>
                    <option value="Competitive English">Competitive English (Banking, SSC, KPSC)</option>
                    <option value="Personality Development">Personality Development</option>
                    <option value="Interview Preparation">Interview Preparation</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Preferred Batch Timing</label>
                  <select
                    name="batch"
                    value={formData.batch}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm bg-white"
                  >
                    <option value="Morning (9 AM - 12 PM)">Morning (9 AM - 12 PM)</option>
                    <option value="Evening (4 PM - 7 PM)">Evening (4 PM - 7 PM)</option>
                    <option value="Weekend Batch">Weekend Batch</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Specific Goal or Note (Optional)</label>
                <textarea
                  name="notes"
                  rows={2}
                  value={formData.notes}
                  onChange={handleChange}
                  placeholder="e.g. Want to speak fluently for job interviews..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none text-sm"
                />
              </div>

              {status.error && (
                <div className="p-3 bg-red-50 text-red-700 border border-red-200 rounded-lg text-sm">
                  {status.error}
                </div>
              )}

              <button
                type="submit"
                disabled={status.loading}
                className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow transition duration-150 disabled:opacity-60 cursor-pointer"
              >
                {status.loading ? "Scheduling Demo Class..." : "Confirm Free Demo Class"}
              </button>
            </form>

            <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
              <span>📍 #66 Srinivas Nilaya, Jay Nagar, Dharwad</span>
              <a
                href="https://wa.me/919606612772?text=Hello%20English%20World%20Academy,%20I%20want%20to%20book%20a%20free%20demo%20class"
                target="_blank"
                rel="noopener noreferrer"
                className="text-green-600 hover:underline font-semibold flex items-center gap-1"
              >
                <i className="bi bi-whatsapp"></i> Quick WhatsApp
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
