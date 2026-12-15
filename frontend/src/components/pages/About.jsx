import React from "react";
import { Link } from "react-router-dom";
import { ACADEMY_FOUNDED_YEAR } from "../../lib/academyInfo";

export default function About() {
  return (
    <div className="ewa-about">
      {/* About Hero */}
      <section className="about-hero relative overflow-hidden text-white min-h-[300px] flex items-center">
        {/* Full-width background image with gradient overlay */}
        <div className="absolute inset-0 z-0">
          <img
            src="/images/about-banner.jpg"
            alt="English World Academy Students and Faculty"
            className="w-full h-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-gray-950/95 via-gray-900/85 to-gray-900/50" />
        </div>

        <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10">
          <div className="max-w-2xl">
            <span className="about-tag inline-flex items-center text-sm sm:text-sm font-semibold text-yellow-300 bg-yellow-400/20 border border-yellow-400/40 px-3 py-1 rounded-full mb-2 backdrop-blur-sm">
              <i className="bi bi-stars mr-1.5 text-yellow-400"></i> Welcome To English World Academy
            </span>
            <h1 className="hero-title text-2xl sm:text-3xl md:text-4xl font-extrabold text-white mt-1 leading-tight">
              Building <span className="text-yellow-400">Confident English Speakers</span> For A Better Future
            </h1>
            <p className="hero-description mt-2.5 text-gray-200 text-sm sm:text-base leading-relaxed">
              English World Academy empowers students, professionals and job seekers through practical English communication, interview preparation, personality development and confidence building.
            </p>
            <div className="hero-buttons mt-4 flex flex-wrap gap-3">
              <Link to="/courses" className="inline-flex items-center justify-center px-5 py-2 rounded-lg font-bold bg-yellow-500 hover:bg-yellow-400 text-gray-950 transition shadow-lg text-sm">
                Explore Courses
              </Link>
              <Link to="/contact" className="inline-flex items-center justify-center px-5 py-2 rounded-lg font-bold border-2 border-white/80 hover:bg-white hover:text-gray-900 text-white transition text-sm">
                Contact Us
              </Link>
            </div>
            <div className="hero-stats mt-5 grid grid-cols-3 gap-6 pt-4 border-t border-white/20 max-w-lg">
              <div className="hero-stat">
                <h2 className="text-xl sm:text-2xl font-extrabold text-white">500+</h2>
                <p className="text-gray-300 text-sm sm:text-sm font-medium">Students</p>
              </div>
              <div className="hero-stat">
                <h2 className="text-xl sm:text-2xl font-extrabold text-white">10+</h2>
                <p className="text-gray-300 text-sm sm:text-sm font-medium">Courses</p>
              </div>
              <div className="hero-stat">
                <h2 className="text-xl sm:text-2xl font-extrabold text-white">100%</h2>
                <p className="text-gray-300 text-sm sm:text-sm font-medium">Success</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Our Story */}
      <section className="story-section py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-8 items-center">
            <div>
              <span className="section-badge text-primary font-semibold">Our Story</span>
              <h2 className="section-title mt-3 text-3xl font-bold">A Journey Of <span>Learning &amp; Excellence</span></h2>
              <p className="mt-4 text-gray-700">
                English World Academy was founded in {ACADEMY_FOUNDED_YEAR} with a vision of making English learning simple, practical and enjoyable.
              </p>
              <p className="mt-2 text-gray-700">
                We believe that confidence grows through speaking, practice and continuous encouragement. Every learner receives personal attention and practical training.
              </p>
              <div className="about-timeline mt-5 space-y-4">
                <div className="about-timeline-item flex items-center">
                  <div className="about-timeline-year w-16 font-bold">{ACADEMY_FOUNDED_YEAR}</div>
                  <div className="about-timeline-content">Academy Established</div>
                </div>
                <div className="about-timeline-item flex items-center">
                  <div className="about-timeline-year w-16 font-bold">2021</div>
                  <div className="about-timeline-content">Expanded Spoken English Programs</div>
                </div>
                <div className="about-timeline-item flex items-center">
                  <div className="about-timeline-year w-16 font-bold">2023</div>
                  <div className="about-timeline-content">Personality Development &amp; Interview Training</div>
                </div>
                <div className="about-timeline-item flex items-center">
                  <div className="about-timeline-year w-16 font-bold">Today</div>
                  <div className="about-timeline-content">Helping Hundreds Of Learners Communicate Confidently</div>
                </div>
              </div>
            </div>
            <div>
              <img src="/images/story.jpg" alt="Our Story" className="img-fluid rounded" />
            </div>
          </div>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="mission-section py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="section-badge text-primary font-semibold">Our Purpose</span>
          <h2 className="section-title mt-3 text-3xl font-bold">
            Mission &amp; <span>Vision</span>
          </h2>
          <p className="mt-4 text-gray-700">
            We are committed to creating confident communicators through practical learning and continuous motivation.
          </p>
        </div>
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 mt-8 grid md:grid-cols-2 gap-6">
          <div className="purpose-card p-6 bg-white rounded-xl shadow-sm border border-blue-100 border-t-4 border-t-blue-600">
            <div className="purpose-header flex items-center gap-3 mb-4">
              <span className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white flex items-center justify-center shadow-sm shrink-0">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <circle cx="12" cy="12" r="9" />
                  <circle cx="12" cy="12" r="5" />
                  <circle cx="12" cy="12" r="1.5" fill="currentColor" />
                </svg>
              </span>
              <h3 className="text-xl font-bold text-gray-900">Our Mission</h3>
            </div>
            <p className="text-gray-700 leading-relaxed">To empower students, professionals, homemakers and job seekers with practical English communication, confidence and personality development through activity‑based learning.</p>
            <ul className="purpose-list list-disc list-inside mt-3 space-y-1 text-gray-700">
              <li>Practical English Communication</li>
              <li>Individual Attention</li>
              <li>Public Speaking</li>
              <li>Interview Preparation</li>
            </ul>
          </div>
          <div className="purpose-card p-6 bg-white rounded-xl shadow-sm border border-amber-100 border-t-4 border-t-amber-500">
            <div className="purpose-header flex items-center gap-3 mb-4">
              <span className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-sm shrink-0">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  <circle cx="12" cy="12" r="3" fill="currentColor" />
                </svg>
              </span>
              <h3 className="text-xl font-bold text-gray-900">Our Vision</h3>
            </div>
            <p className="text-gray-700 leading-relaxed">To become Karnataka's most trusted English language academy by inspiring confidence, communication and lifelong learning.</p>
            <ul className="purpose-list list-disc list-inside mt-3 space-y-1 text-gray-700">
              <li>Student Success</li>
              <li>Quality Education</li>
              <li>Modern Teaching</li>
              <li>Career Development</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="values-section py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center mb-8">
          <span className="section-badge text-primary font-semibold">Core Values</span>
          <h2 className="section-title mt-3 text-3xl font-bold">Why Students <span>Choose Us</span></h2>
        </div>
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-3 gap-6">
          <div className="value-card p-6 bg-white rounded-xl border border-gray-200 shadow-sm text-center hover:shadow-md transition">
            <span className="w-12 h-12 mx-auto mb-3 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-sm">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </span>
            <h4 className="font-bold text-gray-900 text-lg mb-1">Student First</h4>
            <p className="text-gray-600 text-sm">Every learner receives personal guidance and support.</p>
          </div>
          <div className="value-card p-6 bg-white rounded-xl border border-gray-200 shadow-sm text-center hover:shadow-md transition">
            <span className="w-12 h-12 mx-auto mb-3 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </span>
            <h4 className="font-bold text-gray-900 text-lg mb-1">Practical Learning</h4>
            <p className="text-gray-600 text-sm">Interactive speaking sessions instead of only theory.</p>
          </div>
          <div className="value-card p-6 bg-white rounded-xl border border-gray-200 shadow-sm text-center hover:shadow-md transition">
            <span className="w-12 h-12 mx-auto mb-3 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-sm">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
            </span>
            <h4 className="font-bold text-gray-900 text-lg mb-1">Confidence Building</h4>
            <p className="text-gray-600 text-sm">Helping students speak English with confidence.</p>
          </div>
          <div className="value-card p-6 bg-white rounded-xl border border-gray-200 shadow-sm text-center hover:shadow-md transition">
            <span className="w-12 h-12 mx-auto mb-3 rounded-xl bg-gradient-to-br from-violet-600 to-purple-700 text-white flex items-center justify-center shadow-sm">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            </span>
            <h4 className="font-bold text-gray-900 text-lg mb-1">Modern Curriculum</h4>
            <p className="text-gray-600 text-sm">Updated lessons designed for today's learners.</p>
          </div>
          <div className="value-card p-6 bg-white rounded-xl border border-gray-200 shadow-sm text-center hover:shadow-md transition">
            <span className="w-12 h-12 mx-auto mb-3 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shadow-sm">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
              </svg>
            </span>
            <h4 className="font-bold text-gray-900 text-lg mb-1">Quality Education</h4>
            <p className="text-gray-600 text-sm">Professional teaching with practical activities.</p>
          </div>
          <div className="value-card p-6 bg-white rounded-xl border border-gray-200 shadow-sm text-center hover:shadow-md transition">
            <span className="w-12 h-12 mx-auto mb-3 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white flex items-center justify-center shadow-sm">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </span>
            <h4 className="font-bold text-gray-900 text-lg mb-1">Career Growth</h4>
            <p className="text-gray-600 text-sm">Preparing learners for career success.</p>
          </div>
        </div>
      </section>

      {/* Founder */}
      <section className="founder-section py-12">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center">
          <div className="md:w-1/3 mb-6 md:mb-0">
            <img src="/images/founder.jpg" alt="Founder" className="img-fluid rounded" />
          </div>
          <div className="md:w-2/3 md:pl-8">
            <span className="section-badge text-primary font-semibold">Meet Our Founder</span>
            <h2 className="section-title mt-3 text-3xl font-bold">Ravi Pujara</h2>
            <h5 className="text-warning">Founder &amp; English Language Trainer</h5>
            <p className="mt-4 text-gray-700">
              With a passion for teaching and empowering learners, Ravi Pujara founded English World Academy in {ACADEMY_FOUNDED_YEAR} to transform the way English is taught.
            </p>
            <p className="mt-2 text-gray-700">
              His vision is to make every learner confident, articulate and prepared for academic, professional and personal success.
            </p>
            <div className="row mt-4 story-stat grid grid-cols-3 gap-4">
              <div className="story-stat-card text-center">
                <h3 className="text-2xl font-bold">500+</h3>
                <p>Students</p>
              </div>
              <div className="story-stat-card text-center">
                <h3 className="text-2xl font-bold">10+</h3>
                <p>Courses</p>
              </div>
              <div className="story-stat-card text-center">
                <h3 className="text-2xl font-bold">{ACADEMY_FOUNDED_YEAR}</h3>
                <p>Since</p>
              </div>
            </div>
            <Link to="/contact" className="btn btn-warning btn-lg mt-4">Connect With Us</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
