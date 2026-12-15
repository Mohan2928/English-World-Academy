import React from "react";
import { Link } from "react-router-dom";
import { ACADEMY_TRAINING_SINCE } from "../../lib/academyInfo";

export default function Footer({ onOpenDemo }) {
  return (
    <footer className="bg-[#0c2340] text-slate-200 pt-14 pb-8 mt-12 border-t border-blue-900">
      <div className="ewa-container">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-blue-900/80">
          {/* 1. Academy Logo & Short Description */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <img
                src="/images/logo.png"
                alt="English World Academy Logo"
                className="h-12 w-12 object-contain bg-white rounded-lg p-1"
              />
              <div>
                <span className="font-bold text-lg text-white block leading-tight">
                  English World Academy
                </span>
                <span className="text-xs text-amber-300 font-semibold">
                  Dharwad, Karnataka
                </span>
              </div>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed m-0">
              Practical Spoken English, English Grammar, and communication skills training since {ACADEMY_TRAINING_SINCE} with personal mentoring and structured classroom batches.
            </p>
            <p className="text-xs text-slate-400 leading-relaxed m-0">
              #66 Srinivas Nilaya, Lingyat Bhavan, Near Kadamba PG, 2nd Cross, Jay Nagar, Dharwad - 580001.
            </p>
          </div>

          {/* 2. Quick Links */}
          <div>
            <h3 className="!text-white font-bold text-base mb-4">Quick Links</h3>
            <ul className="space-y-2.5 text-sm list-none p-0 m-0">
              <li><Link to="/" className="text-slate-200 hover:text-[#facc15] transition">Home</Link></li>
              <li><Link to="/about" className="text-slate-200 hover:text-[#facc15] transition">About Us</Link></li>
              <li><Link to="/courses" className="text-slate-200 hover:text-[#facc15] transition">All 8 Courses</Link></li>
              <li><Link to="/gallery" className="text-slate-200 hover:text-[#facc15] transition">Academy Gallery</Link></li>
              <li><Link to="/contact" className="text-slate-200 hover:text-[#facc15] transition">Contact &amp; Location</Link></li>
            </ul>
          </div>

          {/* 3. Official Programs */}
          <div>
            <h3 className="!text-white font-bold text-base mb-4">Official Programs</h3>
            <ul className="space-y-2.5 text-sm list-none p-0 m-0">
              <li><Link to="/courses" className="text-slate-200 hover:text-[#facc15] transition">Banking &amp; SSC English</Link></li>
              <li><Link to="/courses" className="text-slate-200 hover:text-[#facc15] transition">Government &amp; State Exams</Link></li>
              <li><Link to="/courses" className="text-slate-200 hover:text-[#facc15] transition">Spoken English for Kids</Link></li>
              <li><Link to="/courses" className="text-slate-200 hover:text-[#facc15] transition">Spoken English &amp; Fluency</Link></li>
              <li><Link to="/courses" className="text-slate-200 hover:text-[#facc15] transition">Interview &amp; Personality</Link></li>
            </ul>
          </div>

          {/* 4. Learning Resources & Actions */}
          <div>
            <h3 className="!text-white font-bold text-base mb-4">Learning &amp; Support</h3>
            <ul className="space-y-2.5 text-sm list-none p-0 m-0 mb-4">
              <li><Link to="/login" className="text-slate-200 hover:text-[#facc15] transition font-semibold">Student Portal Login</Link></li>
              <li><Link to="/register" className="text-slate-200 hover:text-[#facc15] transition">Offline Admission Guide</Link></li>
              <li><Link to="/privacy" className="text-slate-200 hover:text-[#facc15] transition">Privacy Policy</Link></li>
              <li><Link to="/terms" className="text-slate-200 hover:text-[#facc15] transition">Terms &amp; Conditions</Link></li>
            </ul>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onOpenDemo}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition cursor-pointer"
              >
                <i className="bi bi-calendar-check" aria-hidden="true"></i> Book Free Demo
              </button>
              <a
                href="https://wa.me/919606612772?text=Hello%20English%20World%20Academy,%20I%20would%20like%20to%20book%20a%20free%20demo%20class."
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
              >
                <i className="bi bi-whatsapp" aria-hidden="true"></i> WhatsApp
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Legal */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white">
          <p className="m-0">
            © {new Date().getFullYear()} English World Academy, Dharwad. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <a href="tel:+919606612772" className="text-white hover:text-amber-300 transition">+91 96066 12772</a>
            <span className="text-slate-500">•</span>
            <Link to="/privacy" className="text-white hover:text-amber-300 transition">Privacy Policy</Link>
            <span className="text-slate-500">•</span>
            <Link to="/terms" className="text-white hover:text-amber-300 transition">Terms &amp; Conditions</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
