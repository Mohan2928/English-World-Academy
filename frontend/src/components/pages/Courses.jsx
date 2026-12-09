import React from "react";
import { SectionHeading } from "../ui/Helpers";
import { usePublicCourses } from "../../hooks/queries";
import { OFFICIAL_COURSES } from "../../data/coursesData";

export default function Courses() {
  const { data: apiCourses } = usePublicCourses();

  // Preserve exact 8 official courses in official order, enriched with public API fields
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

  // Course Types present across academy offerings
  const courseTypes = [
    {
      label: "Spoken English & Fluency",
      color: "bg-blue-600",
      icon: (
        <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
      ),
    },
    {
      label: "Competitive & Govt Exams",
      color: "bg-amber-500",
      icon: (
        <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
        </svg>
      ),
    },
    {
      label: "Career & Personality Development",
      color: "bg-emerald-600",
      icon: (
        <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      label: "Public Speaking & Communication",
      color: "bg-violet-600",
      icon: (
        <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="ewa-courses-page">
      {/* Course Types & Course Listings as First Main Content */}
      <section className="ewa-section ewa-courses pt-4 sm:pt-6 pb-12">
        <div className="max-w-[1760px] mx-auto px-4 sm:px-6">
          <SectionHeading
            eyebrow="Our Courses"
            title="Professional English Courses"
            description="Explore our complete official curriculum of specialized courses designed for exams, school students, spoken fluency, and career excellence."
          />

          {/* Course Types Overview Bar */}
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 mb-8">
            {courseTypes.map((type) => (
              <span
                key={type.label}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-white border border-blue-200/80 text-blue-950 rounded-full text-sm font-semibold shadow-sm"
              >
                <span className={`w-5 h-5 rounded-full ${type.color} flex items-center justify-center shrink-0`}>
                  {type.icon}
                </span>
                {type.label}
              </span>
            ))}
          </div>

          {/* Course Listings Grid (8 Courses in Exact Order) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {courses.map((course) => {
              const courseTopics = course.topics && course.topics.length > 0
                ? course.topics
                : course.features || [];

              return (
                <article
                  key={course.id || course.name}
                  className="min-w-0 p-5 bg-gradient-to-br from-white via-blue-50/75 to-amber-50/55 rounded-xl shadow-sm border border-blue-200/80 border-t-4 border-t-blue-600 hover:shadow-xl hover:-translate-y-1 transition-all duration-200 flex flex-col justify-between"
                >
                  <div>
                    {/* Course Image */}
                    <div className="mb-4 h-48 overflow-hidden rounded-lg bg-gray-100">
                      <img
                        src={course.image_url || "/images/spoken.jpg"}
                        alt={course.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.src = "/images/spoken.jpg";
                        }}
                      />
                    </div>

                    {/* Category Label */}
                    <span className="inline-block px-2.5 py-0.5 rounded text-sm font-semibold bg-amber-50 border border-amber-200 text-amber-900 mb-2">
                      {course.category_label || "Specialized Program"}
                    </span>

                    {/* Course Name */}
                    <h3 className="text-lg font-bold text-gray-900 mb-2 leading-tight">
                      {course.name}
                    </h3>

                    {/* Target Audience */}
                    {course.target_audience && (
                      <div className="mb-3 px-3 py-1.5 bg-blue-50/90 border border-blue-200/70 rounded-md text-sm text-blue-900 leading-snug">
                        <span className="font-bold text-blue-950">Target: </span>
                        {course.target_audience}
                      </div>
                    )}

                    {/* Description */}
                    <p className="text-gray-700 text-sm sm:text-sm leading-relaxed mb-4">
                      {course.description}
                    </p>

                    {/* Course Topics */}
                    {courseTopics.length > 0 && (
                      <div className="mb-4 bg-white/80 rounded-lg p-2.5 border border-blue-100/80">
                        <p className="text-sm font-semibold text-gray-900 uppercase tracking-wider mb-2">
                          Course Topics:
                        </p>
                        <ul className="space-y-1.5">
                          {courseTopics.map((topic) => (
                            <li key={topic} className="text-sm text-gray-600 flex items-start gap-1.5">
                              <span className="text-emerald-600 font-bold shrink-0 mt-0.5">✓</span>
                              <span>{topic}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Course Details (Duration & Level - No Fees Exposed) */}
                  <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2 text-sm text-gray-600">
                    <span className="flex items-center gap-1.5">
                      <svg className="w-4 h-4 text-blue-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <strong>Duration:</strong> {course.duration || "Awaiting configuration"}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <svg className="w-4 h-4 text-amber-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l9-5-9-5-9 5 9 5z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                      </svg>
                      <strong>Type:</strong> {course.category_label || "All Levels"}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
