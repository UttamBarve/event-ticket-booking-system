interface ApiRequestOptions extends RequestInit {
  token?: string;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  throw new Error(`Not implemented: ${options.method ?? "GET"} ${path}`);
}
