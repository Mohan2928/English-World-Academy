import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPatch, apiPost } from "../../services/apiClient";
import { queryKeys } from "./queryKeys";
import type {
  ContactEnquiry,
  Course,
  CourseEnrollment,
  DashboardStats,
  GalleryImage,
  PaginatedResponse,
  Review,
  StudentProfile,
} from "../../types";

export interface AdminStatsResponse {
  stats: DashboardStats;
  recent_enrollments: Array<{
    id: number;
    student__full_name: string;
    student__email: string;
    course__name: string;
    status: string;
    enrolled_at: string;
  }>;
  recent_enquiries: Array<{
    id: number;
    full_name: string;
    email: string;
    phone: string;
    message: string;
    status?: string;
    created_at: string;
  }>;
}

/**
 * Hook to fetch aggregated admin dashboard statistics and recent activities.
 */
export function useAdminStats() {
  return useQuery({
    queryKey: queryKeys.admin.stats,
    queryFn: () => apiGet<AdminStatsResponse>("/api/admin/stats/"),
    staleTime: 1000 * 60 * 1, // 1 minute cache
  });
}

/**
 * Hook to fetch courses in the admin portal (including Course.fee).
 */
export function useAdminCourses(filters?: {
  search?: string;
  category?: string;
  is_active?: string;
}) {
  const params = new URLSearchParams();
  if (filters?.search?.trim()) params.set("search", filters.search.trim());
  if (filters?.category) params.set("category", filters.category);
  if (filters?.is_active) params.set("is_active", filters.is_active);

  const queryString = params.toString();
  const url = queryString ? `/api/admin/courses/?${queryString}` : "/api/admin/courses/";

  return useQuery({
    queryKey: queryKeys.admin.courses(filters),
    queryFn: () => apiGet<Course[]>(url),
    staleTime: 1000 * 60 * 2,
  });
}

/**
 * Hook to fetch paginated students list for admin portal.
 */
export function useAdminStudents(params?: {
  page?: number;
  page_size?: number;
  search?: string;
  status?: string;
  is_active?: string;
}) {
  const searchParams = new URLSearchParams();
  searchParams.set("page", String(params?.page || 1));
  if (params?.page_size) searchParams.set("page_size", String(params.page_size));
  if (params?.search?.trim()) searchParams.set("search", params.search.trim());
  if (params?.status) searchParams.set("status", params.status);
  if (params?.is_active) searchParams.set("is_active", params.is_active);

  return useQuery({
    queryKey: queryKeys.admin.students(params),
    queryFn: () =>
      apiGet<PaginatedResponse<StudentProfile>>(`/api/admin/students/?${searchParams.toString()}`),
    staleTime: 1000 * 60 * 2,
  });
}

/**
 * Hook to fetch paginated course enrollments for admin portal.
 */
export function useAdminEnrollments(params?: {
  page?: number;
  search?: string;
  status?: string;
  course?: string;
}) {
  const searchParams = new URLSearchParams();
  searchParams.set("page", String(params?.page || 1));
  if (params?.search?.trim()) searchParams.set("search", params.search.trim());
  if (params?.status) searchParams.set("status", params.status);
  if (params?.course) searchParams.set("course", params.course);

  return useQuery({
    queryKey: queryKeys.admin.enrollments(params),
    queryFn: () =>
      apiGet<PaginatedResponse<CourseEnrollment>>(
        `/api/admin/enrollments/?${searchParams.toString()}`
      ),
    staleTime: 1000 * 60 * 2,
  });
}

/**
 * Hook to fetch paginated contact and demo enquiries.
 */
export function useAdminEnquiries(params?: {
  page?: number;
  search?: string;
  type?: string;
  status?: string;
}) {
  const searchParams = new URLSearchParams();
  searchParams.set("page", String(params?.page || 1));
  if (params?.search?.trim()) searchParams.set("search", params.search.trim());
  if (params?.type && params.type !== "all") searchParams.set("type", params.type);
  if (params?.status) searchParams.set("status", params.status);

  return useQuery({
    queryKey: queryKeys.admin.enquiries(params),
    queryFn: () =>
      apiGet<PaginatedResponse<ContactEnquiry>>(`/api/admin/enquiries/?${searchParams.toString()}`),
    staleTime: 1000 * 60 * 1, // 1 minute
  });
}

/**
 * Mutation to update an enquiry's status and/or admin notes with automatic cache invalidation.
 */
export function useUpdateEnquiryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      status,
      admin_notes,
    }: {
      id: number;
      status?: string;
      admin_notes?: string;
    }) =>
      apiPatch<ContactEnquiry>(`/api/admin/enquiries/${id}/`, {
        status,
        admin_notes,
      }),
    onSuccess: () => {
      // Invalidate enquiries and admin stats
      queryClient.invalidateQueries({ queryKey: ["admin", "enquiries"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats });
    },
  });
}

/**
 * Mutation to delete an enquiry record with automatic cache invalidation.
 */
export function useDeleteEnquiryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => apiDelete<{ detail: string }>(`/api/admin/enquiries/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "enquiries"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats });
    },
  });
}

/**
 * Hook to fetch reviews list for admin moderation.
 */
export function useAdminReviews(filters?: {
  search?: string;
  approved?: string;
}) {
  const params = new URLSearchParams();
  if (filters?.search?.trim()) params.set("search", filters.search.trim());
  if (filters?.approved !== undefined && filters?.approved !== "") {
    params.set("approved", filters.approved);
  }

  const queryString = params.toString();
  const url = queryString ? `/api/admin/reviews/?${queryString}` : "/api/admin/reviews/";

  return useQuery({
    queryKey: queryKeys.admin.reviews(filters),
    queryFn: () => apiGet<Review[]>(url),
    staleTime: 1000 * 60 * 1,
  });
}

/**
 * Mutation to update/moderate review (approve, unapprove, edit text/rating).
 */
export function useUpdateReviewMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      ...data
    }: {
      id: number | string;
      name?: string;
      rating?: number;
      message?: string;
      approved?: boolean;
    }) => apiPatch<Review>(`/api/admin/reviews/${id}/`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "reviews"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats });
    },
  });
}

/**
 * Mutation to delete a review.
 */
export function useDeleteReviewMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number | string) =>
      apiDelete<{ detail: string }>(`/api/admin/reviews/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "reviews"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats });
    },
  });
}

/**
 * Hook to fetch gallery images for admin management.
 */
export function useAdminGallery(filters?: { search?: string }) {
  const params = new URLSearchParams();
  if (filters?.search?.trim()) params.set("search", filters.search.trim());

  const queryString = params.toString();
  const url = queryString ? `/api/admin/gallery/?${queryString}` : "/api/admin/gallery/";

  return useQuery({
    queryKey: queryKeys.admin.gallery(filters),
    queryFn: () => apiGet<GalleryImage[]>(url),
    staleTime: 1000 * 60 * 2,
  });
}

/**
 * Mutation to upload a new gallery image.
 */
export function useUploadGalleryImageMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (formData: FormData) =>
      apiPost<GalleryImage>("/api/admin/gallery/", formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "gallery"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.gallery.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats });
    },
  });
}

/**
 * Mutation to edit gallery image title.
 */
export function useUpdateGalleryTitleMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, title }: { id: number; title: string }) =>
      apiPatch<GalleryImage>(`/api/admin/gallery/${id}/`, { title }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "gallery"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.gallery.all });
    },
  });
}

/**
 * Mutation to delete a gallery image.
 */
export function useDeleteGalleryImageMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) =>
      apiDelete<{ detail: string }>(`/api/admin/gallery/${id}/`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "gallery"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.gallery.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats });
    },
  });
}
