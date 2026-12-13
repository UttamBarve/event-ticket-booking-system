export interface ValidationError {
  field: string;
  message: string;
}

interface ErrorResponse {
  message?: string;
  errors?: ValidationError[];
}

interface ApiRequestOptions extends RequestInit {
  token?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly errors: ValidationError[];

  constructor(status: number, message: string, errors: ValidationError[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const baseUrl = (
    import.meta.env.VITE_API_URL || "http://localhost:5000/api"
  ).replace(/\/+$/, "");

  const { token, ...requestOptions } = options;
  const headers = new Headers(requestOptions.headers);

  if (requestOptions.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;

  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...requestOptions,
      headers,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw error;
    }

    throw new ApiError(0, "Unable to connect to the server. Please try again.");
  }

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const error = data as ErrorResponse | null;

    throw new ApiError(
      response.status,
      error?.message || `Request failed (${response.status})`,
      error?.errors ?? [],
    );
  }

  if (data === null) {
    throw new ApiError(response.status, "Invalid server response");
  }

  return data as T;
}
