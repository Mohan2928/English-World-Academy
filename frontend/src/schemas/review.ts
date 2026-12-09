import { z } from "zod";

/**
 * Validation schema for student review submission.
 * Source of truth: website.models.Review & website.serializers.ReviewSerializer
 */
export const reviewSubmissionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Your name is required.")
    .max(100, "Name must not exceed 100 characters."),
  rating: z.coerce
    .number()
    .int("Rating must be a whole number.")
    .min(1, "Rating must be at least 1 star.")
    .max(5, "Rating cannot exceed 5 stars."),
  message: z
    .string()
    .trim()
    .min(1, "Review message is required.")
    .max(2000, "Review message must not exceed 2000 characters."),
  website: z.string().optional(), // Honeypot field
});

export type ReviewSubmissionInput = z.infer<typeof reviewSubmissionSchema>;
