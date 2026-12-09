/**
 * Centralized, type-safe Query Key factory for TanStack Query.
 * Organizes cache keys hierarchically to enable fine-grained invalidation.
 */

export const queryKeys = {
  // Public domain keys
  courses: {
    all: ["courses"] as const,
    public: () => ["courses", "public"] as const,
    detail: (id: number | string) => ["courses", "detail", String(id)] as const,
  },
  reviews: {
    all: ["reviews"] as const,
    approved: () => ["reviews", "approved"] as const,
  },
  gallery: {
    all: ["gallery"] as const,
  },
  cms: {
    banners: ["cms", "banners"] as const,
    faqs: ["cms", "faqs"] as const,
    announcements: ["cms", "announcements"] as const,
    page: (slug: string) => ["cms", "page", slug] as const,
  },

  // Admin domain keys
  admin: {
    stats: ["admin", "stats"] as const,
    courses: (filters?: Record<string, string | number | undefined>) =>
      ["admin", "courses", filters ?? {}] as const,
    students: (params?: Record<string, string | number | undefined>) =>
      ["admin", "students", params ?? {}] as const,
    studentDetail: (id: number | string) =>
      ["admin", "students", "detail", String(id)] as const,
    enrollments: (params?: Record<string, string | number | undefined>) =>
      ["admin", "enrollments", params ?? {}] as const,
    enquiries: (params?: Record<string, string | number | undefined>) =>
      ["admin", "enquiries", params ?? {}] as const,
    reviews: (filters?: Record<string, string | number | undefined>) =>
      ["admin", "reviews", filters ?? {}] as const,
    gallery: (filters?: Record<string, string | number | undefined>) =>
      ["admin", "gallery", filters ?? {}] as const,
  },
};
