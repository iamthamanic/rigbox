/**
 * API fetch helper. No auth.
 */
const getBase = () => import.meta.env.VITE_API_URL || "/api";

export function getBaseUrl(): string {
  return getBase();
}

export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${getBase()}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers } as HeadersInit,
  });
}
