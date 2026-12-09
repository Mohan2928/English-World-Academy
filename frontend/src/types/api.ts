/**
 * Standard API Response and Error Types for English World Academy REST APIs.
 */

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface ApiDetailResponse {
  detail: string;
}

export interface CsrfResponse {
  detail: string;
  csrfToken: string;
}

export interface PasswordStatusResponse {
  must_change_password: boolean;
}

export interface ApiErrorResponse {
  detail?: string;
  [key: string]: unknown;
}

export interface BannerItem {
  id: number;
  title: string;
  description: string;
  image: string | null;
  image_url: string | null;
  link_url: string;
  display_order: number;
  is_published: boolean;
  created_at: string;
}

export interface FAQItem {
  id: number;
  question: string;
  answer: string;
  category: string;
  display_order: number;
  is_published: boolean;
  created_at: string;
}

export interface AnnouncementItem {
  id: number;
  title: string;
  content: string;
  badge_label: string;
  is_published: boolean;
  published_date: string;
  created_at: string;
}

export interface PageItem {
  id: number;
  title: string;
  slug: string;
  content: string;
  seo_title: string;
  seo_description: string;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}
