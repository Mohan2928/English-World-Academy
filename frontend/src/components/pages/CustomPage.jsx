import React, { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { usePublicPage } from "../../hooks/queries";
import { ApiError } from "../../services/apiClient";

export default function CustomPage() {
  const { slug = "" } = useParams();
  const { data: page, isLoading, isError, error } = usePublicPage(slug);

  useEffect(() => {
    if (!page) return;
    const prevTitle = document.title;
    const metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc ? metaDesc.getAttribute("content") : null;

    document.title = page.seo_title || `${page.title} | English World Academy`;
    if (metaDesc && page.seo_description) {
      metaDesc.setAttribute("content", page.seo_description);
    }

    return () => {
      document.title = prevTitle;
      if (metaDesc && prevDesc !== null) {
        metaDesc.setAttribute("content", prevDesc);
      }
    };
  }, [page]);

  if (isLoading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center p-8 text-center text-slate-500" role="status">
        <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mb-3"></div>
        <p className="text-sm font-medium">Loading page...</p>
      </div>
    );
  }

  const isNotFound = isError && error instanceof ApiError && error.status === 404;

  if (isNotFound || (!isError && !page)) {
    return (
      <div className="min-h-[55vh] flex items-center justify-center py-16 px-4 bg-slate-50">
        <div className="max-w-lg w-full bg-white rounded-2xl border border-blue-100 shadow-sm p-8 text-center">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 mb-3">
            404 • Page Not Found
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-3">
            Page Not Found
          </h1>
          <p className="text-slate-600 text-sm sm:text-base mb-6">
            The requested page could not be found or is not currently published.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              to="/"
              className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition"
            >
              Return Home
            </Link>
            <Link
              to="/courses"
              className="px-5 py-2.5 rounded-lg border border-blue-200 text-blue-700 hover:bg-blue-50 font-semibold text-sm transition"
            >
              Explore Courses
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-[55vh] flex items-center justify-center py-16 px-4 bg-slate-50">
        <div className="max-w-lg w-full bg-white rounded-2xl border border-red-200 shadow-sm p-8 text-center" role="alert">
          <h1 className="text-2xl font-bold text-slate-900 mb-2">Unable to Load Page</h1>
          <p className="text-slate-600 text-sm mb-6">
            {error?.message || "A server error occurred while loading this page. Please try again later."}
          </p>
          <Link
            to="/"
            className="inline-block px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  const paragraphs = (page.content || "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="bg-slate-50 min-h-[60vh] py-12 px-4 sm:px-6 lg:px-8">
      <article className="max-w-4xl mx-auto bg-white rounded-2xl border border-blue-100 shadow-sm overflow-hidden">
        <header className="bg-gradient-to-r from-blue-900 to-blue-700 px-6 sm:px-10 py-8 text-white">
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-200 mb-2">
            English World Academy • Dharwad
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            {page.title}
          </h1>
          {page.seo_description && (
            <p className="mt-3 text-blue-100 text-sm sm:text-base max-w-2xl leading-relaxed">
              {page.seo_description}
            </p>
          )}
        </header>

        <div className="px-6 sm:px-10 py-8 space-y-5 text-slate-700 text-base leading-relaxed">
          {paragraphs.length > 0 ? (
            paragraphs.map((para, idx) => (
              <p key={idx} className="whitespace-pre-line m-0">
                {para}
              </p>
            ))
          ) : (
            <p className="text-slate-500 italic m-0">No additional content has been added to this page yet.</p>
          )}

          <div className="pt-6 mt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <Link
              to="/"
              className="text-sm font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-4"
            >
              ← Back to Homepage
            </Link>
            <Link
              to="/contact"
              className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition"
            >
              Contact Academy
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}
