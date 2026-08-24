import axios from "axios";

/**
 * Extract a human-friendly message from an API error response.
 * Prefers the first Zod field error, then the top-level `error` string.
 */
export function apiErrorMessage(err: unknown, fallback = "Something went wrong"): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      | { error?: string; details?: { fieldErrors?: Record<string, string[]> } }
      | undefined;
    const fieldErrors = data?.details?.fieldErrors;
    if (fieldErrors) {
      const values = Object.keys(fieldErrors)
        .map((k) => fieldErrors[k]?.[0])
        .filter(Boolean);
      if (values.length > 0 && typeof values[0] === "string") return values[0] as string;
    }
    if (data?.error) return data.error;
  }
  return fallback;
}
