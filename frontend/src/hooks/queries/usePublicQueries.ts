import { useQuery } from "@tanstack/react-query";
import { ApiError, apiGet } from "../../services/apiClient";
import { queryKeys } from "./queryKeys";
import type { AnnouncementItem, BannerItem, Course, FAQItem, GalleryImage, PageItem, Review } from "../../types";

/**
 * Hook to fetch active public courses.
 * Course fee is intentionally excluded from the public serializer.
 */
export function usePublicCourses() {
  return useQuery({
    queryKey: queryKeys.courses.public(),
    queryFn: () => apiGet<Course[]>("/api/courses/"),
    staleTime: 1000 * 60 * 5, // 5 minutes cache
  });
}

/**
 * Hook to fetch approved student testimonials/reviews.
 */
export function usePublicReviews() {
  return useQuery({
    queryKey: queryKeys.reviews.approved(),
    queryFn: () => apiGet<Review[]>("/api/reviews/"),
    staleTime: 1000 * 60 * 5, // 5 minutes cache
  });
}

/**
 * Hook to fetch public gallery images.
 */
export function usePublicGallery() {
  return useQuery({
    queryKey: queryKeys.gallery.all,
    queryFn: () => apiGet<GalleryImage[]>("/api/gallery/"),
    staleTime: 1000 * 60 * 10, // 10 minutes cache
  });
}

/**
 * Hook to fetch published homepage banners from Django CMS.
 */
export function usePublicBanners() {
  return useQuery({
    queryKey: queryKeys.cms.banners,
    queryFn: () => apiGet<BannerItem[]>("/api/banners/"),
    staleTime: 1000 * 60 * 5,
  });
}

/**
 * Hook to fetch published FAQs from Django CMS.
 */
export function usePublicFaqs() {
  return useQuery({
    queryKey: queryKeys.cms.faqs,
    queryFn: () => apiGet<FAQItem[]>("/api/faqs/"),
    staleTime: 1000 * 60 * 5,
  });
}

/**
 * Hook to fetch published academy announcements from Django CMS.
 */
export function usePublicAnnouncements() {
  return useQuery({
    queryKey: queryKeys.cms.announcements,
    queryFn: () => apiGet<AnnouncementItem[]>("/api/announcements/"),
    staleTime: 1000 * 60 * 5,
  });
}

/**
 * Hook to fetch a published custom CMS page by slug.
 */
export function usePublicPage(slug: string) {
  return useQuery({
    queryKey: queryKeys.cms.page(slug),
    queryFn: () => apiGet<PageItem>(`/api/pages/${encodeURIComponent(slug)}/`),
    enabled: Boolean(slug),
    retry: (failureCount, error) => !(error instanceof ApiError && error.status === 404) && failureCount < 1,
    staleTime: 1000 * 60 * 5,
  });
}
