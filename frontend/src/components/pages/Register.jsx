import React from "react";
import { Link } from "react-router-dom";

export default function Register() {
  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-gray-50">
      <div className="max-w-xl w-full bg-white p-8 sm:p-10 rounded-2xl shadow-lg border border-gray-100">
        <div className="text-center mb-8">
          <Link to="/" className="inline-block mb-3">
            <img
              src="/images/logo.png"
              alt="English World Academy"
              className="h-14 w-auto mx-auto object-contain"
            />
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            Student Admission &amp; Registration
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            English World Academy • Dharwad, Karnataka
          </p>
        </div>

        {/* Offline Admission Policy Notice */}
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 mb-6">
          <div className="flex items-start gap-3">
            <i className="bi bi-info-circle-fill text-amber-600 text-lg mt-0.5"></i>
            <div className="text-sm sm:text-sm leading-relaxed">
              <strong className="block font-semibold mb-1">Institutional Offline Admission Policy</strong>
              Admissions and fee payments at English World Academy are conducted strictly offline at our Dharwad center. To ensure individual counseling and course placement, <strong>public online self-registration is disabled</strong>.
            </div>
          </div>
        </div>

        {/* 3-Step Enrollment Guide */}
        <div className="space-y-4 mb-8">
          <h2 className="text-sm font-bold text-gray-800 uppercase tracking-wide">
            How Admission &amp; Account Provisioning Works:
          </h2>

          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-gray-50 border border-gray-100">
            <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm shrink-0">
              1
            </div>
            <div className="text-sm text-gray-600 leading-relaxed">
              <strong className="text-gray-900 block font-semibold">In-Person Counseling &amp; Demo:</strong>
              Visit our institute in Jay Nagar, Dharwad or request a free demo session. Our faculty assesses your English level to determine the optimal course.
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-gray-50 border border-gray-100">
            <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm shrink-0">
              2
            </div>
            <div className="text-sm text-gray-600 leading-relaxed">
              <strong className="text-gray-900 block font-semibold">Offline Admission &amp; Account Provisioning:</strong>
              Complete your admission in person. Administration issues an official fee receipt and provisions your student account with initial login credentials.
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-gray-50 border border-gray-100">
            <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm shrink-0">
              3
            </div>
            <div className="text-sm text-gray-600 leading-relaxed">
              <strong className="text-gray-900 block font-semibold">First-Login Portal Activation:</strong>
              Log in to the student portal, set your private permanent password, and accept the{" "}
              <Link to="/terms" className="text-blue-600 underline font-medium">Terms &amp; Conditions</Link>{" "}
              and{" "}
              <Link to="/privacy" className="text-blue-600 underline font-medium">Privacy Policy</Link>{" "}
              to unlock your learning dashboard.
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          <Link
            to="/login"
            className="w-full flex justify-center py-3 px-4 rounded-xl shadow-sm text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 transition"
          >
            Already Admitted? Sign In to Student Portal
          </Link>
          <Link
            to="/contact"
            className="w-full flex justify-center py-3 px-4 rounded-xl border border-gray-300 text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 transition"
          >
            Contact Academy &amp; Book Free Demo
          </Link>
        </div>

        {/* Footer info */}
        <div className="mt-8 pt-6 border-t border-gray-100 text-center text-sm text-gray-500 space-y-2">
          <p>
            English World Academy, #66 Srinivas Nilaya, Jay Nagar, Dharwad - 580001
          </p>
          <div className="flex justify-center gap-4">
            <Link to="/terms" className="hover:text-blue-600 underline">Terms &amp; Conditions</Link>
            <span>•</span>
            <Link to="/privacy" className="hover:text-blue-600 underline">Privacy Policy</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
