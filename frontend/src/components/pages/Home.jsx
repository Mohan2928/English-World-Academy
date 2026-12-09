import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { SectionHeading, Stars } from "../ui/Helpers";
import { contactEnquirySchema, reviewSubmissionSchema, validateForm } from "../../schemas";
import {
  usePublicAnnouncements,
  usePublicBanners,
  usePublicCourses,
  usePublicFaqs,
  usePublicGallery,
  usePublicReviews,
} from "../../hooks/queries";
import { OFFICIAL_COURSES } from "../../data/coursesData";
import { apiPost } from "../../services/apiClient";

const ACADEMY_PHOTOS = [
  { src: "/images/eng1.jpg", alt: "English World Academy classroom session in Dharwad" },
  { src: "/images/eng2.jpg", alt: "Spoken English practice session at English World Academy" },
  { src: "/images/eng3.jpg", alt: "Interactive group discussion activity in Dharwad" },
  { src: "/images/eng4.jpg", alt: "English communication and interview preparation class" },
];

const WHY_CHOOSE_ITEMS = [
  {
    title: "Supportive Learning Environment",
    description: "Learn in a welcoming, encouraging offline classroom where every learner feels comfortable speaking.",
    icon: (
      <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    title: "Personal Attention & Mentoring",
    description: "Individual guidance tailored to your current English level—whether you are starting out or refining fluency.",
    icon: (
      <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    ),
  },
  {
    title: "Regular Practice & Evaluation",
    description: "Consistent speaking exercises, grammar drills, and periodic assessments to track real progress.",
    icon: (
      <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    title: "Structured Learning Materials",
    description: "Curated study notes, exercises, and guided practice resources for classroom and home revision.",
    icon: (
      <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
      </svg>
    ),
  },
];

const TEACHING_APPROACH_STEPS = [
  {
    step: "01",
    title: "Beginner to Advanced Levels",
    description: "Structured pathways designed for beginners building foundational confidence as well as advanced learners polishing fluency.",
  },
  {
    step: "02",
    title: "Spoken English & Grammar Together",
    description: "Practical spoken English paired with clear English grammar instruction so you speak accurately and naturally.",
  },
  {
    step: "03",
    title: "Guided Practice & Evaluation",
    description: "Regular classroom conversations, interactive activities, and ongoing trainer feedback help reinforce every lesson.",
  },
  {
    step: "04",
    title: "Dedicated Learning Resources",
    description: "Enrolled students receive structured learning materials and access to the academy Student Portal for practice and assessments.",
  },
];

function getSafeBannerUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  // Accept single-slash internal paths (reject protocol-relative '//' and control chars)
  const hasControlChars = [...trimmed].some((ch) => {
    const code = ch.charCodeAt(0);
    return code < 32 || code === 127;
  });
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !hasControlChars) {
    return { type: "internal", href: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") {
      return { type: "external", href: parsed.toString() };
    }
  } catch {
    // Reject invalid URLs
  }
  return null;
}

export default function Home() {
  const { data: apiCourses } = usePublicCourses();
  const { data: apiReviews, isLoading: reviewsLoading } = usePublicReviews();
  const { data: apiGallery } = usePublicGallery();
  const { data: apiBanners } = usePublicBanners();
  const { data: apiAnnouncements } = usePublicAnnouncements();
  const { data: apiFaqs } = usePublicFaqs();

  const galleryImages =
    apiGallery && apiGallery.length > 0
      ? apiGallery.slice(0, 4).map((img, idx) => ({
          id: img.id || idx,
          src: img.image_url || img.url || "/images/eng1.jpg",
          alt: img.title || "English World Academy Dharwad classroom gallery",
        }))
      : ACADEMY_PHOTOS;

  const courses = OFFICIAL_COURSES.map((official) => {
    const match = Array.isArray(apiCourses)
      ? apiCourses.find((c) => c.name === official.name)
      : null;
    if (!match) return official;
    return {
      ...official,
      ...match,
      target_audience: match.target_audience || official.target_audience,
      topics: match.topics && match.topics.length ? match.topics : official.topics,
      features: match.features && match.features.length ? match.features : official.features,
      image_url: match.image_url || match.image || official.image_url,
      duration: match.duration || official.duration,
      category_label: match.category_label || official.category_label,
    };
  });

  const approvedReviews = Array.isArray(apiReviews) ? apiReviews : [];
  const publishedAnnouncements = Array.isArray(apiAnnouncements) ? apiAnnouncements : [];
  const publishedFaqs = Array.isArray(apiFaqs) ? apiFaqs : [];

  const heroSlides =
    apiBanners && apiBanners.length > 0
      ? apiBanners.map((b, idx) => ({
          image: b.image_url || ACADEMY_PHOTOS[idx % ACADEMY_PHOTOS.length].src,
          alt: b.title || "English World Academy Dharwad",
          eyebrow: "English World Academy • Dharwad",
          title: idx === 0 ? "Learn English. Speak with Confidence." : b.title,
          description:
            idx === 0 && !b.description
              ? "Build your English communication and grammar skills through guided learning, regular practice and a supportive classroom environment."
              : b.description || "Build your English communication and grammar skills through guided learning, regular practice and a supportive classroom environment.",
          linkUrl: b.link_url || "",
        }))
      : [
          {
            image: "/images/eng1.jpg",
            alt: "English World Academy classroom in Dharwad",
            eyebrow: "English World Academy • Dharwad • Est. January 2020",
            title: "Learn English. Speak with Confidence.",
            description:
              "Build your English communication and grammar skills through guided learning, regular practice and a supportive classroom environment.",
          },
          {
            image: "/images/eng2.jpg",
            alt: "Spoken English and grammar classes in Dharwad",
            eyebrow: "Spoken English & Grammar",
            title: "Guided Classroom Learning for Every Level",
            description:
              "Structured beginner and advanced batches with personal attention, mentoring, and regular practice.",
          },
          {
            image: "/images/eng3.jpg",
            alt: "Group discussion practice at English World Academy",
            eyebrow: "Practice & Evaluation",
            title: "Communicate Clearly in Real Situations",
            description:
              "Interactive speaking sessions, practical exercises, and constructive feedback from dedicated trainers.",
          },
        ];

  const [activeSlide, setActiveSlide] = useState(0);
  const [openFaqId, setOpenFaqId] = useState(null);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [contact, setContact] = useState({ full_name: "", email: "", phone: "", message: "" });
  const [review, setReview] = useState({ name: "", rating: "5", message: "" });
  const [contactState, setContactState] = useState({ loading: false, message: "", error: false });
  const [reviewState, setReviewState] = useState({ loading: false, message: "", error: false });

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const interval = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % heroSlides.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [heroSlides.length]);

  const safeSlideIndex = activeSlide % heroSlides.length;
  const currentSlide = heroSlides[safeSlideIndex];
  const safeBannerLink = getSafeBannerUrl(currentSlide.linkUrl);

  const updateContact = (e) => setContact({ ...contact, [e.target.name]: e.target.value });
  const updateReview = (e) => setReview({ ...review, [e.target.name]: e.target.value });

  async function submitContact(e) {
    e.preventDefault();
    const validation = validateForm(contactEnquirySchema, contact);
    if (!validation.success) {
      setContactState({ loading: false, message: validation.error, error: true });
      return;
    }

    setContactState({ loading: true, message: "", error: false });
    try {
      await apiPost("/api/contact/", validation.data);
      setContact({ full_name: "", email: "", phone: "", message: "" });
      setContactState({
        loading: false,
        message: "Thank you! Your enquiry has been submitted successfully.",
        error: false,
      });
    } catch (err) {
      setContactState({
        loading: false,
        message: err.message || "Unable to send your message. Please try again.",
        error: true,
      });
    }
  }

  async function submitReview(e) {
    e.preventDefault();
    const validation = validateForm(reviewSubmissionSchema, {
      ...review,
      rating: Number(review.rating),
    });
    if (!validation.success) {
      setReviewState({ loading: false, message: validation.error, error: true });
      return;
    }

    setReviewState({ loading: true, message: "", error: false });
    try {
      await apiPost("/api/reviews/submit/", validation.data);
      setReview({ name: "", rating: "5", message: "" });
      setReviewState({
        loading: false,
        message: "Thank you! Your review has been submitted for approval.",
        error: false,
      });
    } catch (err) {
      setReviewState({
        loading: false,
        message: err.message || "Unable to submit your review. Please try again.",
        error: true,
      });
    }
  }

  return (
    <div className="ewa-home bg-white text-slate-800">
      {/* 1. Hero Section */}
      <section id="home" className="ewa-hero" aria-label="Academy introduction">
        <img
          className="ewa-hero-image"
          src={currentSlide.image}
          alt={currentSlide.alt}
        />
        <div className="ewa-hero-overlay" />
        <div className="ewa-hero-content" key={safeSlideIndex}>
          {currentSlide.eyebrow && (
            <span className="ewa-hero-badge">{currentSlide.eyebrow}</span>
          )}
          <h1>{currentSlide.title}</h1>
          <p>{currentSlide.description}</p>
          <div className="ewa-hero-actions">
            <a className="ewa-button ewa-button-primary" href="#courses">
              Explore Courses
            </a>
            <a className="ewa-button ewa-button-outline" href="#contact">
              Contact Academy
            </a>
            {safeBannerLink?.type === "internal" && (
              <Link className="ewa-button ewa-button-outline" to={safeBannerLink.href}>
                Learn More →
              </Link>
            )}
            {safeBannerLink?.type === "external" && (
              <a
                className="ewa-button ewa-button-outline"
                href={safeBannerLink.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                Learn More ↗
              </a>
            )}
          </div>
        </div>
        {heroSlides.length > 1 && (
          <>
            <div className="ewa-slide-controls" aria-label="Hero slides">
              {heroSlides.map((_, i) => (
                <button
                  key={i}
                  className={i === safeSlideIndex ? "selected" : ""}
                  onClick={() => setActiveSlide(i)}
                  aria-label={`Show slide ${i + 1}`}
                  type="button"
                />
              ))}
            </div>
            <button
              className="ewa-slide-arrow prev"
              onClick={() => setActiveSlide((safeSlideIndex - 1 + heroSlides.length) % heroSlides.length)}
              aria-label="Previous slide"
              type="button"
            >
              ‹
            </button>
            <button
              className="ewa-slide-arrow next"
              onClick={() => setActiveSlide((safeSlideIndex + 1) % heroSlides.length)}
              aria-label="Next slide"
              type="button"
            >
              ›
            </button>
          </>
        )}
      </section>

      {/* 2. Academy Introduction & Establishment Year */}
      <section id="about" className="ewa-section ewa-about">
        <div className="ewa-container ewa-about-grid">
          <div className="ewa-about-photo">
            <img
              src="/images/eng1.jpg"
              alt="Students and trainers at English World Academy, Jay Nagar, Dharwad"
            />
            <div className="ewa-photo-caption">Established January 2020 • Dharwad</div>
          </div>
          <div className="ewa-about-copy">
            <span className="ewa-eyebrow">About the Academy</span>
            <h2>English World Academy, Dharwad</h2>
            <p className="ewa-lead">
              Established in January 2020 in Jay Nagar, Dharwad, English World Academy is dedicated to helping learners build strong Spoken English, English Grammar, and everyday communication skills.
            </p>
            <p>
              Whether you are a beginner starting from the fundamentals or an advanced learner refining fluency for career and academic goals, our offline classroom programs combine guided mentoring, regular practice, structured learning materials, and supportive evaluation.
            </p>
            <div className="grid sm:grid-cols-2 gap-3 mt-6">
              <div className="p-4 rounded-xl bg-white border border-blue-100 shadow-sm">
                <strong className="block text-blue-700 text-sm font-bold uppercase tracking-wide">
                  Established
                </strong>
                <span className="text-slate-800 font-semibold text-base">January 2020</span>
              </div>
              <div className="p-4 rounded-xl bg-white border border-blue-100 shadow-sm">
                <strong className="block text-blue-700 text-sm font-bold uppercase tracking-wide">
                  Learning Levels
                </strong>
                <span className="text-slate-800 font-semibold text-base">Beginner to Advanced</span>
              </div>
            </div>
            <div className="mt-6">
              <Link
                to="/about"
                className="inline-flex items-center gap-2 text-blue-700 font-semibold hover:text-blue-800 underline underline-offset-4"
              >
                Learn more about our academy →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Three Featured Courses */}
      <section id="courses" className="py-16 bg-white border-t border-slate-100">
        <div className="ewa-container">
          <SectionHeading
            eyebrow="Featured Programs"
            title="Featured Courses"
            description="Explore three of our core training programs below, or view all eight official courses offered at English World Academy."
          />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {courses.slice(0, 3).map((course) => {
              const courseTopics =
                course.topics && course.topics.length > 0
                  ? course.topics
                  : course.features || [];

              return (
                <article
                  key={course.id || course.name}
                  className="group bg-white rounded-2xl border border-blue-100 border-t-4 border-t-blue-800 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-200 flex flex-col overflow-hidden"
                >
                  <div className="aspect-[16/10] w-full bg-slate-100 overflow-hidden">
                    <img
                      src={course.image_url || "/images/spoken.jpg"}
                      alt={`${course.name} at English World Academy Dharwad`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        e.currentTarget.src = "/images/spoken.jpg";
                      }}
                    />
                  </div>
                  <div className="p-6 flex flex-col flex-1">
                    <span className="inline-block self-start px-3 py-1 rounded-full text-xs font-bold bg-amber-50 border border-amber-200 text-amber-800 mb-3">
                      {course.category_label || "Specialized Program"}
                    </span>
                    <h3 className="text-xl font-bold text-slate-900 mb-2 leading-snug">
                      {course.name}
                    </h3>

                    {course.target_audience && (
                      <div className="mb-3 px-3 py-2 rounded-lg bg-blue-50/90 border border-blue-100 text-sm text-blue-900 leading-snug">
                        <strong className="font-bold text-blue-950">Target:</strong> {course.target_audience}
                      </div>
                    )}

                    <p className="text-slate-600 text-base leading-relaxed mb-4">
                      {course.description}
                    </p>

                    {courseTopics.length > 0 && (
                      <div className="mt-auto pt-4 border-t border-slate-100">
                        <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                          Key Topics
                        </span>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-sm text-slate-700">
                          {courseTopics.slice(0, 4).map((topic) => (
                            <li key={topic} className="flex items-start gap-1.5">
                              <span className="text-emerald-600 font-bold shrink-0">✓</span>
                              <span>{topic}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-500">
                        {course.duration && course.duration !== "Awaiting configuration"
                          ? course.duration
                          : "Offline Classroom Batch"}
                      </span>
                      <Link
                        to="/courses"
                        className="inline-flex items-center gap-1 text-sm font-bold text-blue-700 hover:text-blue-900 transition"
                      >
                        Learn More <span aria-hidden="true">→</span>
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="mt-10 text-center">
            <Link
              to="/courses"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-blue-800 hover:bg-blue-900 text-white font-bold text-base shadow-md hover:shadow-lg transition"
            >
              View All 8 Courses <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Why Choose English World Academy */}
      <section className="py-16 bg-gradient-to-b from-blue-50/70 to-slate-50 border-y border-blue-100/70">
        <div className="ewa-container">
          <SectionHeading
            eyebrow="Our Strengths"
            title={
              <>
                Why Choose <span>English World Academy?</span>
              </>
            }
            description="Practical classroom instruction in Dharwad built around personal attention, regular practice, and clear grammar foundations."
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {WHY_CHOOSE_ITEMS.map((item) => (
              <article
                key={item.title}
                className="bg-white p-6 rounded-2xl border border-blue-100 shadow-sm hover:shadow-md hover:border-blue-300 transition flex flex-col"
              >
                <span className="w-12 h-12 rounded-xl bg-blue-900 text-amber-300 flex items-center justify-center text-xl shadow-sm mb-4">
                  {item.icon}
                </span>
                <h3 className="text-lg font-bold text-slate-900 mb-2">{item.title}</h3>
                <p className="text-slate-600 text-base leading-relaxed m-0">{item.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Teaching Approach & Learning Experience */}
      <section id="approach" className="py-16 bg-white">
        <div className="ewa-container">
          <SectionHeading
            eyebrow="How You Learn"
            title="Teaching Approach & Learning Experience"
            description="A step-by-step classroom experience designed to make English speaking and grammar clear, structured, and practical."
          />
          <div className="relative">
            <div
              className="hidden lg:block absolute top-6 left-12 right-12 h-0.5 bg-blue-200"
              aria-hidden="true"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative">
              {TEACHING_APPROACH_STEPS.map((item) => (
                <article
                  key={item.step}
                  className="p-6 rounded-2xl bg-slate-50/80 border border-blue-100 hover:border-blue-300 hover:bg-white transition shadow-sm flex flex-col"
                >
                  <div className="flex items-center gap-3 mb-4">
                    <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-blue-900 text-white font-extrabold text-base ring-4 ring-amber-200/80 shadow-sm relative z-10">
                      {item.step}
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                      Step {item.step}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mb-2">{item.title}</h3>
                  <p className="text-slate-600 text-base leading-relaxed m-0">{item.description}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Academy Gallery */}
      <section id="gallery" className="py-16 bg-blue-50/45 border-y border-blue-100/70">
        <div className="ewa-container">
          <SectionHeading
            eyebrow="Campus & Classroom"
            title="Academy Gallery"
            description="Genuine moments from classroom sessions and communication activities at our Dharwad center."
          />
          <div className="flex flex-wrap justify-center gap-6">
            {galleryImages.map((img) => (
              <button
                key={img.id || img.src}
                type="button"
                onClick={() => setLightboxImage(img)}
                className="group w-full sm:w-72 md:w-80 rounded-2xl overflow-hidden shadow-sm hover:shadow-xl border border-blue-100 bg-white transition cursor-pointer text-left"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <img
                    src={img.src}
                    alt={img.alt}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
              </button>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link
              to="/gallery"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-blue-800 hover:bg-blue-900 text-white font-bold text-base shadow-md hover:shadow-lg transition"
            >
              View All Photos <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Gallery Lightbox Modal */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Gallery image preview"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Close image preview"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-white/95 hover:bg-white text-slate-800 shadow-md flex items-center justify-center font-bold cursor-pointer"
            >
              ✕
            </button>
            <img
              src={lightboxImage.src}
              alt={lightboxImage.alt}
              className="w-full max-h-[78vh] object-contain bg-slate-900"
            />
            {lightboxImage.alt && (
              <p className="px-5 py-3 text-sm font-medium text-slate-700 bg-white m-0">
                {lightboxImage.alt}
              </p>
            )}
          </div>
        </div>
      )}

      {/* 7. Genuine Student Reviews */}
      <section className="py-16 bg-white" id="testimonials">
        <div className="ewa-container">
          <SectionHeading
            eyebrow="Student Feedback"
            title="Genuine Student Reviews"
            description="Verified reviews approved by the academy administration."
          />
          {reviewsLoading ? (
            <p className="text-center text-slate-500 py-6">Loading approved reviews...</p>
          ) : approvedReviews.length > 0 ? (
            <div className="flex flex-wrap justify-center gap-6 mb-10">
              {approvedReviews.slice(0, 6).map((item) => (
                <article
                  key={item.id}
                  className="w-full sm:w-80 lg:w-96 p-6 rounded-2xl bg-slate-50/70 border border-blue-100 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <Stars rating={item.rating} />
                    <p className="text-slate-700 text-base leading-relaxed mt-3 mb-5">
                      “{item.message}”
                    </p>
                  </div>
                  <div className="flex items-center gap-3 pt-4 border-t border-slate-200/80">
                    <span className="w-10 h-10 rounded-full bg-blue-900 text-white font-bold flex items-center justify-center shrink-0">
                      {(item.name || "S").charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <strong className="block text-slate-900 text-base">{item.name}</strong>
                      <small className="text-emerald-700 font-medium text-xs">
                        Approved Student Review
                      </small>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="max-w-xl mx-auto text-center p-6 rounded-2xl bg-slate-50 border border-blue-100 shadow-sm mb-8">
              <p className="text-slate-600 m-0">
                No approved student reviews are published yet. If you have studied at English World Academy, share your experience below.
              </p>
            </div>
          )}

          <div className="max-w-2xl mx-auto bg-white p-6 sm:p-8 rounded-2xl border border-blue-100 shadow-sm">
            <h3 className="text-xl font-bold text-slate-900 text-center mb-1">
              Share Your Experience
            </h3>
            <p className="text-sm text-slate-500 text-center mb-5">
              Studied with us? Submit a review for academy approval.
            </p>
            <form onSubmit={submitReview} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block text-sm font-semibold text-slate-700">
                  Your Name
                  <input
                    name="name"
                    value={review.name}
                    onChange={updateReview}
                    required
                    maxLength={100}
                    className="mt-1.5 w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
                  />
                </label>
                <label className="block text-sm font-semibold text-slate-700">
                  Your Rating
                  <select
                    name="rating"
                    value={review.rating}
                    onChange={updateReview}
                    className="mt-1.5 w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-900 bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} stars
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block text-sm font-semibold text-slate-700">
                Your Review
                <textarea
                  name="message"
                  rows={3}
                  value={review.message}
                  onChange={updateReview}
                  required
                  className="mt-1.5 w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
                />
              </label>
              {reviewState.message && (
                <p
                  className={reviewState.error ? "ewa-form-message error" : "ewa-form-message"}
                  role="status"
                >
                  {reviewState.message}
                </p>
              )}
              <button
                className="w-full py-3 px-6 rounded-xl bg-blue-800 hover:bg-blue-900 text-white font-bold text-base shadow-sm transition disabled:opacity-60 cursor-pointer"
                type="submit"
                disabled={reviewState.loading}
              >
                {reviewState.loading ? "Submitting..." : "Submit Review"}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* 8. Announcements (CMS-driven — shown only when published notices exist) */}
      {publishedAnnouncements.length > 0 && (
        <section id="announcements" className="ewa-section bg-slate-50 border-t border-slate-100">
          <div className="ewa-container">
            <SectionHeading
              eyebrow="Notice Board"
              title="Academy Announcements"
              description="Latest batch updates and official notices published by English World Academy."
            />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {publishedAnnouncements.slice(0, 6).map((notice) => (
                <article
                  key={notice.id}
                  className="p-6 rounded-2xl bg-white border border-blue-100 shadow-sm flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="inline-block px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                        {notice.badge_label || "Notice"}
                      </span>
                      {notice.published_date && (
                        <time className="text-xs text-slate-500 font-medium">
                          {notice.published_date}
                        </time>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mb-2">{notice.title}</h3>
                    <p className="text-slate-600 text-base leading-relaxed m-0">{notice.content}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 9. Frequently Asked Questions (CMS-driven — shown only when published FAQs exist) */}
      {publishedFaqs.length > 0 && (
        <section id="faqs" className="ewa-section bg-white border-t border-slate-100">
          <div className="ewa-container">
            <SectionHeading
              eyebrow="Help & Guidance"
              title="Frequently Asked Questions"
              description="Common questions about classes, levels, and offline admissions at English World Academy."
            />
            <div className="max-w-3xl mx-auto space-y-3">
              {publishedFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div
                    key={faq.id}
                    className="rounded-xl bg-white border border-blue-100 shadow-sm overflow-hidden"
                  >
                    <button
                      type="button"
                      className="w-full text-left px-6 py-4 flex items-center justify-between gap-4 font-semibold text-slate-900 hover:bg-blue-50/50 transition"
                      aria-expanded={isOpen}
                      aria-controls={`faq-panel-${faq.id}`}
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    >
                      <span>{faq.question}</span>
                      <span className="text-blue-600 text-xl font-bold shrink-0" aria-hidden="true">
                        {isOpen ? "−" : "+"}
                      </span>
                    </button>
                    {isOpen && (
                      <div
                        id={`faq-panel-${faq.id}`}
                        className="px-6 pb-5 pt-1 text-slate-600 text-base leading-relaxed border-t border-slate-100"
                      >
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 10. Contact & Location */}
      <section id="contact" className="py-16 bg-gradient-to-b from-blue-50/70 to-white border-t border-blue-100">
        <div className="ewa-container">
          <SectionHeading
            eyebrow="Contact & Location"
            title="Visit or Contact English World Academy"
            description="Visit our Dharwad center for in-person counseling and offline admissions, or send an enquiry below."
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 bg-white p-7 sm:p-8 rounded-2xl border border-blue-100 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-2xl font-bold text-slate-900 mb-6">English World Academy</h3>
                <div className="space-y-5">
                  <div className="flex items-start gap-4">
                    <span
                      className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center text-lg shrink-0"
                      aria-hidden="true"
                    >
                      ⌖
                    </span>
                    <div>
                      <strong className="block text-slate-900 text-base mb-0.5">Address</strong>
                      <p className="text-slate-600 text-base leading-relaxed m-0">
                        #66 Srinivas Nilaya, Lingyat Bhavan, Near Kadamba PG,
                        <br />
                        2nd Cross, Jay Nagar, Dharwad - 580001, Karnataka.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-4">
                    <span
                      className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center text-lg shrink-0"
                      aria-hidden="true"
                    >
                      ☎
                    </span>
                    <div>
                      <strong className="block text-slate-900 text-base mb-0.5">Phone</strong>
                      <a href="tel:+919606612772" className="text-blue-700 hover:underline font-medium text-base">
                        +91 96066 12772
                      </a>
                    </div>
                  </div>
                  <div className="flex items-start gap-4">
                    <span
                      className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center text-lg shrink-0"
                      aria-hidden="true"
                    >
                      ✉
                    </span>
                    <div>
                      <strong className="block text-slate-900 text-base mb-0.5">Email</strong>
                      <a
                        href="mailto:info@englishworldacademy.com"
                        className="text-blue-700 hover:underline font-medium text-base break-all"
                      >
                        info@englishworldacademy.com
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-7 pt-5 border-t border-slate-100 space-y-3">
                <a
                  className="inline-flex items-center gap-1.5 text-blue-700 hover:text-blue-900 font-semibold text-base"
                  href="https://maps.google.com/?q=English+World+Academy+Dharwad"
                  target="_blank"
                  rel="noreferrer"
                >
                  View on Google Maps ↗
                </a>
                <div className="grid grid-cols-2 gap-3">
                  <a
                    href="tel:+919606612772"
                    className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-sm font-bold transition"
                  >
                    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                    </svg>
                    Call Now
                  </a>
                  <a
                    href="https://wa.me/919606612772?text=Hello%20English%20World%20Academy,%20I%20would%20like%20to%20know%20about%20courses%20and%20admissions."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition"
                  >
                    <i className="bi bi-whatsapp text-base" aria-hidden="true"></i>
                    WhatsApp
                  </a>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white p-7 sm:p-8 rounded-2xl border border-blue-100 shadow-sm">
              <h3 className="text-2xl font-bold text-slate-900 mb-5">Send Us an Enquiry</h3>
              <form onSubmit={submitContact} className="space-y-4">
                <label className="block text-sm font-semibold text-slate-700">
                  Full Name
                  <input
                    name="full_name"
                    value={contact.full_name}
                    onChange={updateContact}
                    required
                    maxLength={100}
                    className="mt-1.5 w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
                  />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block text-sm font-semibold text-slate-700">
                    Email Address
                    <input
                      type="email"
                      name="email"
                      value={contact.email}
                      onChange={updateContact}
                      required
                      className="mt-1.5 w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
                    />
                  </label>
                  <label className="block text-sm font-semibold text-slate-700">
                    Phone Number
                    <input
                      type="tel"
                      name="phone"
                      value={contact.phone}
                      onChange={updateContact}
                      required
                      maxLength={15}
                      className="mt-1.5 w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
                    />
                  </label>
                </div>
                <label className="block text-sm font-semibold text-slate-700">
                  Your Message
                  <textarea
                    name="message"
                    rows={4}
                    value={contact.message}
                    onChange={updateContact}
                    required
                    className="mt-1.5 w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
                  />
                </label>
                {contactState.message && (
                  <p
                    className={contactState.error ? "ewa-form-message error" : "ewa-form-message"}
                    role="status"
                  >
                    {contactState.message}
                  </p>
                )}
                <button
                  className="w-full py-3 px-6 rounded-xl bg-blue-800 hover:bg-blue-900 text-white font-bold text-base shadow-sm transition disabled:opacity-60 cursor-pointer"
                  type="submit"
                  disabled={contactState.loading}
                >
                  {contactState.loading ? "Sending..." : "Send Enquiry"}
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
