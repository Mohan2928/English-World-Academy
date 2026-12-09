import React from "react";
import { Link } from "react-router-dom";
import { container } from "../ui/DesignSystem";

export default function TermsConditions() {
  return (
    <div className="bg-gray-50 py-12">
      <div className={container + " max-w-4xl"}>
        {/* Breadcrumb */}
        <nav className="mb-6 text-xs text-gray-500 flex items-center gap-2" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-blue-600 transition">Home</Link>
          <span>/</span>
          <span className="text-gray-800 font-medium">Terms & Conditions</span>
        </nav>

        {/* Header Banner */}
        <div className="bg-white rounded-2xl p-8 sm:p-10 shadow-sm border border-gray-100 mb-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 mb-3">
            <i className="bi bi-file-earmark-text"></i> Institutional Terms of Service
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
            Terms & Conditions
          </h1>
          <p className="mt-3 text-sm text-gray-600 leading-relaxed">
            Effective Date: November 2026 • English World Academy, Dharwad, Karnataka
          </p>
          <p className="mt-4 text-sm text-gray-700 leading-relaxed">
            Welcome to English World Academy. By accessing or using our website, submitting an enquiry, or accessing student portal services, you agree to comply with and be bound by the following Terms & Conditions. Please read them carefully before using our services.
          </p>
        </div>

        {/* Terms Content Sections */}
        <div className="space-y-6 text-gray-700 text-sm leading-relaxed">
          {/* Section 1 */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center text-xs font-bold">1</span>
              Website Usage & Permitted Activities
            </h2>
            <p className="mb-3">
              This website provides educational information regarding English language courses, training faculty, demonstration sessions, and learning modules offered by English World Academy in Dharwad.
            </p>
            <ul className="list-disc pl-5 space-y-2 text-gray-600">
              <li>You agree to use this website solely for lawful educational purposes and in accordance with applicable laws in Karnataka and India.</li>
              <li>You agree not to attempt unauthorized penetration testing, vulnerability scanning, automated scraping, denial-of-service attacks, or credential stuffing against any academy endpoints.</li>
              <li>Public visitors may view course descriptions, syllabi outlines, and faculty profiles, and may submit contact or demo class requests.</li>
            </ul>
          </div>

          {/* Section 2 */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center text-xs font-bold">2</span>
              Student Accounts & Credential Security
            </h2>
            <p className="mb-3">
              Student portal accounts are provisioned exclusively by academy administrators upon verified offline admission:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-gray-600">
              <li>
                <strong>Account Provisioning:</strong> Students do not self-register online. Following classroom admission, an administrator creates the student account and issues initial credentials with a temporary password.
              </li>
              <li>
                <strong>Mandatory Password Update:</strong> Upon first login, students must set a confidential permanent password (minimum 8 characters) before gaining access to portal dashboards and course materials.
              </li>
              <li>
                <strong>Credential Confidentiality:</strong> Students are strictly responsible for maintaining the confidentiality of their login credentials. Sharing portal credentials with non-enrolled individuals is strictly prohibited and grounds for immediate portal suspension.
              </li>
            </ul>
          </div>

          {/* Section 3 */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center text-xs font-bold">3</span>
              Offline Admissions & Course Fee Policy
            </h2>
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 font-medium mb-3">
              <i className="bi bi-info-circle-fill me-2 text-blue-600"></i>
              Admissions and fee collections are conducted strictly offline at the English World Academy center in Dharwad. No online payments or payment gateways operate on this platform.
            </div>
            <ul className="list-disc pl-5 space-y-2 text-gray-600">
              <li>
                <strong>Fee Inquiries:</strong> Course fee structures, payment installment schedules, and batch allocations are provided in-person during academic counseling at the Dharwad institute or over verified institutional phone/WhatsApp channels.
              </li>
              <li>
                <strong>Receipt & Documentation:</strong> Official institutional receipts are issued in-person for all offline payments.
              </li>
              <li>
                <strong>Fee Policy:</strong> Once formal classroom instruction commences, course fees are non-refundable and non-transferable, except under extenuating circumstances approved in writing by the Academy Director.
              </li>
            </ul>
          </div>

          {/* Section 4 */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center text-xs font-bold">4</span>
              Course Material Usage & Intellectual Property
            </h2>
            <p className="mb-3">
              All educational content published on this website and within the Student Portal—including lecture notes, grammar guides, vocabulary lists, reading passages, audio recordings, video lessons, and assessment questions—is the intellectual property of English World Academy.
            </p>
            <ul className="list-disc pl-5 space-y-2 text-gray-600">
              <li>
                <strong>Access Prerequisite:</strong> Access to course materials requires an active, approved enrollment in that specific course verified by institutional staff.
              </li>
              <li>
                <strong>Limited Educational License:</strong> Enrolled students are granted a non-exclusive, non-transferable, revocable license to view and download study materials solely for their personal, non-commercial educational use.
              </li>
              <li>
                <strong>Prohibited Reproduction:</strong> You may not copy, record, republish, redistribute, broadcast, sell, or upload academy study materials to third-party file sharing websites, AI model training datasets, or social media platforms.
              </li>
            </ul>
          </div>

          {/* Section 5 */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center text-xs font-bold">5</span>
              Student Code of Conduct & Review Moderation
            </h2>
            <p className="mb-3">
              To ensure a supportive and respectful learning community:
            </p>
            <ul className="list-disc pl-5 space-y-2 text-gray-600">
              <li>Students must treat fellow learners, trainers, and administrative staff with dignity and courtesy during group discussions and classroom interactions.</li>
              <li>Student reviews and testimonials submitted through the portal must represent genuine, honest personal experiences and must not contain defamatory, abusive, or inappropriate language. All reviews undergo administrative moderation prior to public display.</li>
              <li>The Academy reserves the right to suspend or revoke student portal access for individuals who engage in harassment, academic dishonesty, or violation of these Terms.</li>
            </ul>
          </div>

          {/* Section 6 */}
          <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-sm border border-gray-100">
            <h2 className="text-xl font-bold text-gray-900 mb-3 flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center text-xs font-bold">6</span>
              Governing Law & Institutional Contact
            </h2>
            <p className="mb-3">
              These Terms & Conditions are governed by and construed in accordance with the laws of the State of Karnataka and the Republic of India. Any disputes arising in connection with academy services shall be subject to the exclusive jurisdiction of the competent courts in Dharwad, Karnataka.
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
