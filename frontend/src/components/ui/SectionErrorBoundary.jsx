import React from "react";
import { Sentry } from "../../lib/sentry";

/**
 * Section-level error boundary.
 *
 * If one section/page crashes while rendering, only that section is
 * replaced with a friendly message and a "Try Again" button. The surrounding
 * layout (navbar, footer, admin sidebar, providers) keeps working, unlike
 * the single whole-app boundary in App.jsx which remains as a last resort
 * for crashes in providers/router code itself.
 */
function SectionFallback({ title, resetError }) {
  return (
    <div className="flex items-center justify-center p-6 sm:p-10" role="alert">
      <div className="max-w-md w-full bg-white border border-red-200 rounded-2xl p-8 text-center shadow-sm">
        <div className="w-14 h-14 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">
          ⚠️
        </div>
        <h2 className="text-xl font-bold mb-2 text-slate-900">Something went wrong</h2>
        <p className="text-slate-500 text-sm mb-6">
          {title} ran into a problem and could not be displayed. The rest of the site still
          works — please try again.
        </p>
        {resetError && (
          <button
            type="button"
            onClick={() => resetError()}
            className="px-6 py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-medium rounded-xl transition cursor-pointer"
          >
            Try Again
          </button>
        )}
      </div>
    </div>
  );
}

export default function SectionErrorBoundary({ children, title = "This section" }) {
  return (
    <Sentry.ErrorBoundary
      fallback={({ resetError }) => <SectionFallback title={title} resetError={resetError} />}
    >
      {children}
    </Sentry.ErrorBoundary>
  );
}
