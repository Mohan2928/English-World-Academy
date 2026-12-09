import React, { useState } from "react";
import { SectionHeading } from "../ui/Helpers";
import { contactEnquirySchema, validateForm } from "../../schemas";
import { apiPost } from "../../services/apiClient";

export default function Contact() {
  const [contact, setContact] = useState({ full_name: "", email: "", phone: "", message: "" });
  const [state, setState] = useState({ loading: false, message: "", error: false });

  const update = (e) => {
    setContact({ ...contact, [e.target.name]: e.target.value });
  };

  async function submit(e) {
    e.preventDefault();

    const validation = validateForm(contactEnquirySchema, contact);
    if (!validation.success) {
      setState({ loading: false, message: validation.error, error: true });
      return;
    }

    setState({ loading: true, message: "", error: false });
    try {
      await apiPost("/api/contact/", validation.data);
      setContact({ full_name: "", email: "", phone: "", message: "" });
      setState({ loading: false, message: "Thank you! Your enquiry has been submitted.", error: false });
    } catch (err) {
      setState({ loading: false, message: err.message || "Could not connect to the server.", error: true });
    }
  }

  return (
    <div className="ewa-contact-page">
      <section className="ewa-section ewa-contact py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-5xl">
          <SectionHeading
            eyebrow="Contact Us"
            title="Get in Touch"
            description="We'd love to hear from you. Contact us for course details or admission enquiries."
          />
          <div className="grid md:grid-cols-2 gap-6 items-start">
            <div className="ewa-contact-info bg-white p-6 rounded-lg shadow-sm border border-gray-100">
              <div className="mb-4 overflow-hidden rounded-lg max-h-48">
                <img
                  src="/images/contact.jpg"
                  alt="English World Academy Dharwad"
                  className="w-full h-48 object-cover rounded-lg"
                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                />
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-4">English World Academy</h3>
              <p className="mb-3 text-gray-700">
                <strong className="block text-gray-900 mb-1">📍 Address:</strong>
                #66 Srinivas Nilaya, Lingyat Bhavan, Near Kadamba PG,<br />
                2nd Cross, Jay Nagar, Dharwad - 580001, Karnataka, India.
              </p>
              <p className="mb-3 text-gray-700">
                <strong className="block text-gray-900 mb-1">📞 Phone / WhatsApp:</strong>
                <a href="tel:+919606612772" className="text-blue-600 font-semibold hover:underline">+91 96066 12772</a>
                <span className="block text-sm text-gray-500 mt-0.5">(Listed contact: 08105988716)</span>
              </p>
              <p className="mb-3 text-gray-700">
                <strong className="block text-gray-900 mb-1">✉️ Email:</strong>
                <a href="mailto:info@englishworldacademy.com" className="text-blue-600 hover:underline">info@englishworldacademy.com</a>
              </p>
              <p className="text-gray-700">
                <strong className="block text-gray-900 mb-1">🕒 Working Hours:</strong>
                Monday to Saturday: 9:00 AM – 7:00 PM<br />
                <span className="text-sm text-gray-500">Sunday: Closed</span>
              </p>
            </div>
            <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 max-w-md w-full mx-auto md:mx-0">
              <h3 className="text-lg font-bold text-gray-900 mb-3">Send Us a Message</h3>
              <form onSubmit={submit} className="space-y-3">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Full Name</label>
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
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Email Address</label>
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
                    <label className="block text-sm font-semibold text-gray-700 mb-1">Phone Number</label>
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
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Your Message</label>
                  <textarea
                    name="message"
                    rows={3}
                    value={contact.message}
                    onChange={update}
                    required
                    placeholder="Ask about spoken English courses, timings, fee details..."
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  ></textarea>
                </div>
                {state.message && (
                  <div
                    className={`p-3 rounded-md text-sm ${
                      state.error ? "bg-red-50 text-red-700 border border-red-200" : "bg-green-50 text-green-700 border border-green-200"
                    }`}
                    role="status"
                  >
                    {state.message}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={state.loading}
                  className="w-full py-2.5 px-6 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-md shadow transition duration-150 ease-in-out disabled:opacity-60 cursor-pointer"
                >
                  {state.loading ? "Sending Message..." : "Send Message"}
                </button>
              </form>
              <div className="mt-3 pt-3 border-t border-gray-100 grid grid-cols-2 gap-2.5">
                <a
                  href="tel:+919606612772"
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-sm font-semibold transition"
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
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition"
                >
                  <i className="bi bi-whatsapp text-sm"></i>
                  WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
