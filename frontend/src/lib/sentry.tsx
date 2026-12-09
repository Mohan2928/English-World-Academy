import React from "react";
import * as Sentry from "@sentry/react";

/**
 * Sensitive field keys that must be redacted from error events and breadcrumbs.
 */
const SENSITIVE_KEYS = new Set([
  "password",
  "new_password",
  "current_password",
  "confirm_password",
  "token",
  "csrftoken",
  "csrfmiddlewaretoken",
  "sessionid",
  "admin_notes",
  "admin_remarks",
  "secret",
  "phone",
]);

/**
 * Recursively redacts sensitive keys from an object.
 */
export function redactObject(obj: unknown, depth = 0): unknown {
  if (depth > 5 || !obj || typeof obj !== "object") return obj;

  if (Array.isArray(obj)) {
    return obj.map((item) => redactObject(item, depth + 1));
  }

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const lowerKey = key.toLowerCase();
    if (Array.from(SENSITIVE_KEYS).some((s) => lowerKey.includes(s))) {
      result[key] = "[REDACTED]";
    } else if (typeof value === "object" && value !== null) {
      result[key] = redactObject(value, depth + 1);
    } else {
      result[key] = value;
    }
  }
  return result;
}

/**
 * Initializes Sentry if VITE_SENTRY_DSN is configured.
 * If VITE_SENTRY_DSN is empty or unset, Sentry remains disabled with zero runtime overhead.
 */
export function initSentry(): void {
  const dsn = (import.meta.env.VITE_SENTRY_DSN as string | undefined)?.trim();

  if (!dsn) {
    // Sentry disabled when DSN is missing
    return;
  }

  Sentry.init({
    dsn,
    environment: (import.meta.env.MODE as string) || "development",
    tracesSampleRate: Number(import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE || 0.2),
    sendDefaultPii: false,
    beforeSend(event) {
      // 1. Scrub request headers and cookies
      if (event.request) {
        if (event.request.headers) {
          const sensitiveHeaders = ["cookie", "authorization", "x-csrftoken", "x-csrf-token"];
          for (const header of sensitiveHeaders) {
            if (header in event.request.headers) {
              event.request.headers[header] = "[REDACTED]";
            }
          }
        }
        if (event.request.cookies) {
          if (typeof event.request.cookies === "object") {
            const scrubbedCookies: Record<string, string> = {};
            for (const key of Object.keys(event.request.cookies)) {
              scrubbedCookies[key] = "[REDACTED]";
            }
            event.request.cookies = scrubbedCookies;
          }
        }
        if (event.request.data) {
          event.request.data = redactObject(event.request.data);
        }
      }

      // 2. Scrub user personally identifiable information
      if (event.user) {
        delete event.user.email;
        delete event.user.username;
        delete event.user.ip_address;
      }

      // 3. Scrub extra context
      if (event.extra) {
        event.extra = redactObject(event.extra) as Record<string, unknown>;
      }

      return event;
    },
    beforeBreadcrumb(breadcrumb) {
      // Scrub sensitive URLs or data in breadcrumbs
      if (breadcrumb.category === "xhr" || breadcrumb.category === "fetch") {
        const url = breadcrumb.data?.url as string | undefined;
        if (url && (url.includes("/login") || url.includes("/password") || url.includes("/auth"))) {
          if (breadcrumb.data) {
            breadcrumb.data = redactObject(breadcrumb.data) as Record<string, unknown>;
          }
        }
      }
      return breadcrumb;
    },
  });
}

/**
 * User-friendly fallback UI displayed when an uncaught frontend error occurs.
 */
export function SentryFallback({
  error,
  resetError,
}: {
  error: unknown;
  resetError?: () => void;
}) {
  return (
    <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center shadow-xl">
        <div className="w-16 h-16 bg-rose-500/10 text-rose-400 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">
          ⚠️
        </div>
        <h1 className="text-2xl font-bold mb-2 text-white">Something went wrong</h1>
        <p className="text-slate-400 text-sm mb-6">
          An unexpected error occurred while displaying this page. Our team has been notified.
        </p>
        {resetError && (
          <button
            onClick={() => resetError()}
            className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-xl transition"
          >
            Try Again
          </button>
        )}
      </div>
    </div>
  );
}

export { Sentry };
