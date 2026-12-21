import { authStore } from "../lib/auth";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

const SIGN_IN_NEEDED = "Sign in to continue.";

async function send(method: string, path: string, token: string, body?: unknown) {
  try {
    return await fetch(`/api${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      0,
      "Could not reach the server. Check that Accountable is running and try again.",
    );
  }
}

/** One try, and when the API says the token is no good, one renewal and one more try. */
async function sendSignedIn(method: string, path: string, body?: unknown): Promise<Response> {
  const token = await authStore.accessToken();
  if (!token) throw new ApiError(401, SIGN_IN_NEEDED);
  const first = await send(method, path, token, body);
  if (first.status !== 401) return first;
  try {
    await authStore.refresh(token);
  } catch (error) {
    throw new ApiError(0, error instanceof Error ? error.message : SIGN_IN_NEEDED);
  }
  const fresh = await authStore.accessToken();
  const second = fresh ? await send(method, path, fresh, body) : first;
  if (second.status === 401) authStore.signOut();
  return second;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await sendSignedIn(method, path, body);
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data.detail ?? "Something went wrong. Try again.",
      data.errors ?? {},
    );
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};
