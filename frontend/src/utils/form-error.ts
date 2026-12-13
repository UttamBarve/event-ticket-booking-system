import { ApiError } from "../services/api";

export function getFormError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.errors.length > 0) {
      return error.errors
        .map((item) => `${item.field}: ${item.message}`)
        .join(". ");
    }

    return error.message;
  }

  return "Something went wrong. Please try again.";
}
