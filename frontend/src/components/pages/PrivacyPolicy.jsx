import React from "react";
import { Link } from "react-router-dom";
import { container } from "../ui/DesignSystem";

export default function PrivacyPolicy() {
  return (
    <div className="bg-gray-50 py-12">
      <div className={container + " max-w-4xl"}>
        {/* Breadcrumb */}
        <nav className="mb-6 text-xs text-gray-500 flex items-center gap-2" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-blue-600 transition">Home</Link>
          <span>/</span>
          <span className="text-gray-800 font-medium">Privacy Policy</span>
        </nav>

        {/* Header Banner */}
        <div className="bg-white rounded-2xl p-8 sm:p-10 shadow-sm border border-gray-100 mb-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 mb-3">
            <i className="bi bi-shield-check"></i> Institutional Privacy Notice
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
            Privacy Policy
          </h1>
          <p className="mt-3 text-sm text-gray-600 leading-relaxed">
            Effective Date: November 2026 • English World Academy, Dharwad, Karnataka
          </p>
          <p className="mt-4 text-sm text-gray-700 leading-relaxed">
            English World Academy ("we", "our", or "the Academy") is committed to safeguarding the privacy of our students, prospective applicants, and website visitors. This Privacy Policy details how we collect, handle, store, and protect your personal information in connection with our public website and student portal.
          </p>
        </div>

        {/* Policy Content Sections */}
        <div className="space-y-6 text-gray-700 text-sm leading-relaxed">
          {/* Section 1 */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold">1</span>
              Personal Information We Collect
            </h2>
            <p className="mb-3">
              We collect only the information necessary to provide language instruction, coordinate demo classes, manage student admissions, and deliver digital learning materials:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-gray-600">
              <li>
                <strong>Prospective Students & Enquiries:</strong> Full name, phone number, email address, preferred study batch, and optional enquiry messages submitted via our contact and demo booking forms.
              </li>
              <li>
                <strong>Admitted Students:</strong> Full name, email address (used as student username), telephone number, educational background, assigned course enrollments, and academic progress records.
              </li>
              <li>
                <strong>Account & Security Credentials:</strong> Cryptographically hashed passwords (managed securely via Django PBKDF2 hashing; plain text passwords are never stored or logged) and password-change timestamps.
              </li>
              <li>
                <strong>Learning Activity & Assessment Data:</strong> Quiz submissions, score attempts, completion timestamps, and exercise interactions within the Online Learning portal.
              </li>
              <li>
                <strong>Technical & Security Metadata:</strong> Login attempt timestamps, IP addresses for rate-limiting and audit trails, and session identifiers necessary for maintaining secure authentication.
              </li>
            </ul>
          </div>

          {/* Section 2 */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold">2</span>
              How We Use Your Information
            </h2>
            <p className="mb-3">
              Personal information collected by English World Academy is utilized strictly for educational and administrative purposes:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-gray-600">
              <li>Facilitating offline student admission and assigning students to their enrolled courses.</li>
              <li>Coordinating free demo classes, offline batch schedules, and student counseling sessions.</li>
              <li>Providing authenticated access to curriculum syllabi, reading exercises, listening comprehensions, and quizzes.</li>
              <li>Enforcing security safeguards, preventing unauthorized credential stuffing, and protecting course materials.</li>
              <li>Publishing student reviews and testimonials only after explicit student submission and administrative moderation.</li>
            </ul>
          </div>

          {/* Section 3 */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold">3</span>
              Information Storage and Security
            </h2>
            <p className="mb-3">
              We implement comprehensive technical and organizational safeguards designed to protect student data against unauthorized access, disclosure, or alteration:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-gray-600">
              <li>
                <strong>Database Protection:</strong> Student records and learning progress are stored in an authenticated PostgreSQL database configured with restricted network access.
              </li>
              <li>
                <strong>Protected Study Materials:</strong> Copyrighted course documents, audio files, and lesson videos are stored in a private directory segregated from public web server directories and served only through authenticated streaming endpoints that verify course enrollment.
              </li>
              <li>
                <strong>Session Security & Cookie Flags:</strong> Authentication is handled via secure HTTP-only cookies with CSRF token verification and SameSite protection.
              </li>
              <li>
                <strong>Automated Lockout Protection:</strong> The system enforces automated temporary lockouts (1 hour) after repeated failed authentication attempts to safeguard accounts against brute-force attacks.
              </li>
            </ul>
          </div>

          {/* Section 4 */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold">4</span>
              Third-Party Sharing & Data Selling Policy
            </h2>
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 font-medium mb-3">
              <i className="bi bi-shield-lock-fill me-2 text-emerald-600"></i>
              English World Academy does NOT sell, rent, monetize, or trade student personal information to any third parties, advertisers, or data brokers.
            </div>
            <p className="text-gray-600">
              We do not embed third-party advertising networks, analytics trackers, or social media pixel trackers on our platform. Information is shared only with institutional staff directly responsible for classroom instruction and student administration, or when strictly required by applicable Indian law.
            </p>
          </div>

          {/* Section 5 */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold">5</span>
              Student Data Rights & Access
            </h2>
            <p className="mb-3">
              Enrolled students possess the following rights regarding their information:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-gray-600">
              <li><strong>Profile Access:</strong> View your registered profile details, active course enrollments, and quiz attempt history anytime in the Student Portal.</li>
              <li><strong>Profile Update:</strong> Update your contact telephone number or password through portal profile controls.</li>
              <li><strong>Correction of Academic Records:</strong> Request corrections to your name or enrollment records by contacting the academy administration offline at our Dharwad center.</li>
            </ul>
          </div>

          {/* Section 6 */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold">6</span>
              Contact Information
            </h2>
            <p className="mb-3">
              If you have questions, concerns, or requests regarding this Privacy Policy or our data practices, please contact our administration:
            </p>
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 text-xs sm:text-sm text-gray-700 space-y-1">
              <p className="font-bold text-gray-900">English World Academy</p>
              <p>#66 Srinivas Nilaya, Lingyat Bhavan, Near Kadamba PG, 2nd Cross, Jay Nagar, Dharwad - 580001, Karnataka, India</p>
              <p>Phone: <a href="tel:+919606612772" className="text-blue-600 hover:underline">+91 96066 12772</a></p>
              <p>Email: <a href="mailto:info@englishworldacademy.com" className="text-blue-600 hover:underline">info@englishworldacademy.com</a></p>
            </div>
          </div>
        </div>

        {/* Back Link */}
        <div className="mt-8 text-center">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700 transition">
            <i className="bi bi-arrow-left"></i> Return to Academy Homepage
          </Link>
        </div>
      </div>
    </div>
  );
}
