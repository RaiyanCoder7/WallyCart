const API_BASE_URL = "/api";

export const apiFetch = (
  path: string,
  options: RequestInit = {}
): Promise<Response> => {
  return fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: "include",
  });
};