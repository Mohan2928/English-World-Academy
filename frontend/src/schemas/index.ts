import { z, ZodSchema } from "zod";

export * from "./auth";
export * from "./enquiry";
export * from "./review";

export interface ValidationSuccess<T> {
  success: true;
  data: T;
}

export interface ValidationFailure {
  success: false;
  error: string;
  fieldErrors: Record<string, string>;
}

export type ValidationResult<T> = ValidationSuccess<T> | ValidationFailure;

/**
 * Helper to validate form data against a Zod schema.
 * Returns either validated typed data or formatted user-friendly error messages.
 */
export function validateForm<T>(schema: ZodSchema<T>, data: unknown): ValidationResult<T> {
  const result = schema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }

  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }

  const firstError = result.error.issues[0]?.message || "Please correct the errors in the form.";

  return {
    success: false,
    error: firstError,
    fieldErrors,
  };
}
