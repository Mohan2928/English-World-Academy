import { z } from "zod";

/**
 * Validation schema for student portal login.
 * Source of truth: website.api_views.StudentLoginAPIView
 */
export const studentLoginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Please enter a valid email address.")
    .max(150, "Email address must not exceed 150 characters."),
  password: z
    .string()
    .min(1, "Password is required."),
});

export type StudentLoginInput = z.infer<typeof studentLoginSchema>;

/**
 * Validation schema for administrator portal login.
 * Source of truth: website.api_admin_views.AdminLoginSerializer
 */
export const adminLoginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, "Administrator username or email is required."),
  password: z
    .string()
    .min(1, "Password is required."),
});

export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
