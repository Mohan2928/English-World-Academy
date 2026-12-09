import { z } from "zod";

/**
 * Common phone number validation regex:
 * Accepts standard phone digits with optional leading '+' and optional dashes/spaces.
 * Must be between 7 and 15 characters (matching Django Contact.phone max_length=15).
 */
const phoneRegex = /^\+?[0-9\s\-()]{7,15}$/;

/**
 * Validation schema for general contact enquiries.
 * Source of truth: website.models.Contact & website.serializers.ContactSerializer
 */
export const contactEnquirySchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Full name is required.")
    .max(100, "Full name must not exceed 100 characters."),
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Please enter a valid email address.")
    .max(150, "Email address must not exceed 150 characters."),
  phone: z
    .string()
    .trim()
    .min(1, "Phone number is required.")
    .regex(phoneRegex, "Please enter a valid phone number (e.g. +91 96066 12772).")
    .max(15, "Phone number must not exceed 15 characters."),
  message: z
    .string()
    .trim()
    .min(1, "Message is required.")
    .max(2000, "Message must not exceed 2000 characters."),
  website: z.string().optional(), // Honeypot field
});

export type ContactEnquiryInput = z.infer<typeof contactEnquirySchema>;

/**
 * Validation schema for free demo class booking requests.
 * Source of truth: frontend.src.components.ui.DemoModal & backend Contact API
 */
export const demoRequestSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Full name is required.")
    .max(100, "Full name must not exceed 100 characters."),
  phone: z
    .string()
    .trim()
    .min(1, "Phone number is required.")
    .regex(phoneRegex, "Please enter a valid phone number (e.g. +91 96066 12772).")
    .max(15, "Phone number must not exceed 15 characters."),
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Please enter a valid email address.")
    .max(150, "Email address must not exceed 150 characters."),
  course: z
    .string()
    .trim()
    .min(1, "Please select a course."),
  batch: z
    .string()
    .trim()
    .min(1, "Please select a preferred batch timing."),
  notes: z
    .string()
    .max(1000, "Notes must not exceed 1000 characters.")
    .optional()
    .or(z.literal("")),
});

export type DemoRequestInput = z.infer<typeof demoRequestSchema>;
