/** The signed-in session: kept in the browser's storage and renewed with Supabase Auth.
 *  Plain `fetch`, no client library. The browser only ever holds the publishable key. */

export interface Session {
  accessToken: string;
  refreshToken: string;
  /** Seconds since 1970, when the access token stops working. */
  expiresAt: number;
  email: string;
}

export interface AuthState {
  /** False until we know whether a saved session still works. */
  loaded: boolean;
  session: Session | null;
}

export type AuthView = "loading" | "signedOut" | "signedIn";

export function authView(state: AuthState): AuthView {
  if (!state.loaded) return "loading";
  return state.session ? "signedIn" : "signedOut";
}

export const SESSION_STORAGE_KEY = "accountable-session";
export const WRONG_PASSWORD = "The email or password is wrong.";
export const NO_CONNECTION =
  "Can't reach the sign-in service. Check your connection and try again.";
export const SIGN_IN_FAILED = "Signing in isn't working right now. Try again.";
/** Renew a little before the token stops working, so a request never carries a dead one. */
const RENEW_BEFORE_SECONDS = 30;

/** `rejected` is true when Supabase answered that the credentials or refresh token are no good. */
export class AuthError extends Error {
  constructor(
    message: string,
    public rejected = false,
  ) {
    super(message);
  }
}

type SavedStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Reading `localStorage` itself can throw when a browser blocks storage. */
function browserStorage(): SavedStorage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function readSession(storage: SavedStorage | undefined = browserStorage()): Session | null {
  try {
    const parsed = JSON.parse(storage?.getItem(SESSION_STORAGE_KEY) ?? "null");
    const ok =
      parsed &&
      typeof parsed.accessToken === "string" &&
      typeof parsed.refreshToken === "string" &&
      typeof parsed.expiresAt === "number" &&
      typeof parsed.email === "string";
    return ok ? (parsed as Session) : null;
  } catch {
    return null;
  }
}

export function saveSession(
  session: Session | null,
  storage: SavedStorage | undefined = browserStorage(),
) {
  try {
    if (session) storage?.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    else storage?.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // The session just isn't remembered across reloads.
  }
}

export function needsRenewal(session: Session, nowSeconds: number): boolean {
  return session.expiresAt - nowSeconds <= RENEW_BEFORE_SECONDS;
}

/** Turns Supabase's token answer into our session, or throws if it isn't one. */
export function toSession(answer: unknown, nowSeconds: number): Session {
  const a = answer as {
    access_token?: unknown;
    refresh_token?: unknown;
    expires_in?: unknown;
    user?: { email?: unknown };
  } | null;
  if (
    typeof a?.access_token !== "string" ||
    typeof a.refresh_token !== "string" ||
    typeof a.expires_in !== "number" ||
    typeof a.user?.email !== "string"
  )
    throw new AuthError(SIGN_IN_FAILED);
  return {
    accessToken: a.access_token,
    refreshToken: a.refresh_token,
    expiresAt: Math.floor(nowSeconds + a.expires_in),
    email: a.user.email,
  };
}

/** Runs `task` once at a time: callers that arrive while it is running share its result. */
export function singleFlight<T>(task: () => Promise<T>): () => Promise<T> {
  let running: Promise<T> | undefined;
  return () => {
    running ??= task().finally(() => {
      running = undefined;
    });
    return running;
  };
}

export interface AuthDeps {
  fetch: typeof fetch;
  storage?: SavedStorage;
  supabaseUrl: string;
  publishableKey: string;
  nowSeconds: () => number;
  /** Calls back when another tab changes the saved session. Returns a way to stop listening. */
  onStorageChange?: (callback: () => void) => () => void;
}

function browserDeps(): AuthDeps {
  return {
    fetch: (...args) => fetch(...args),
    supabaseUrl: (import.meta.env.SUPABASE_URL ?? "").replace(/\/$/, ""),
    publishableKey: import.meta.env.SUPABASE_PUBLISHABLE_KEY ?? "",
    nowSeconds: () => Date.now() / 1000,
    onStorageChange(callback) {
      const listener = (event: StorageEvent) => {
        if (event.key === SESSION_STORAGE_KEY || event.key === null) callback();
      };
      globalThis.addEventListener?.("storage", listener);
      return () => globalThis.removeEventListener?.("storage", listener);
    },
  };
}

export function createAuthStore(deps: AuthDeps) {
  const storage = deps.storage ?? browserStorage();
  let state: AuthState = { loaded: false, session: null };
  const listeners = new Set<() => void>();

  function set(session: Session | null) {
    state = { loaded: true, session };
    saveSession(session, storage);
    listeners.forEach((listener) => listener());
  }

  /** Another tab renewed or signed out: take what it saved, without writing it back. */
  function adoptSavedSession() {
    if (!state.loaded) return;
    state = { loaded: true, session: readSession(storage) };
    listeners.forEach((listener) => listener());
  }

  async function ask(path: string, body: unknown, token?: string): Promise<Response> {
    try {
      return await deps.fetch(`${deps.supabaseUrl}/auth/v1/${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: deps.publishableKey,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
    } catch {
      throw new AuthError(NO_CONNECTION);
    }
  }

  async function sessionFrom(response: Response, rejectedMessage: string): Promise<Session> {
    if (response.status === 400 || response.status === 401)
      throw new AuthError(rejectedMessage, true);
    if (!response.ok) throw new AuthError(SIGN_IN_FAILED);
    return toSession(await response.json().catch(() => null), deps.nowSeconds());
  }

  async function signIn(email: string, password: string): Promise<void> {
    const response = await ask("token?grant_type=password", { email, password });
    set(await sessionFrom(response, WRONG_PASSWORD));
  }

  /** Renews the session. If Supabase refuses the refresh token the person is signed out. */
  const renew = singleFlight(async () => {
    let current = state.session;
    if (!current) return;
    // Refresh tokens work once. Another tab may already have renewed, so use what it saved.
    const saved = readSession(storage);
    if (saved && saved.refreshToken !== current.refreshToken) {
      adoptSavedSession();
      current = saved;
      if (!needsRenewal(saved, deps.nowSeconds())) return;
    }
    try {
      const response = await ask("token?grant_type=refresh_token", {
        refresh_token: current.refreshToken,
      });
      set(await sessionFrom(response, SIGN_IN_FAILED));
    } catch (error) {
      if (error instanceof AuthError && error.rejected) set(null);
      throw error;
    }
  });

  /** Renews, unless another request already replaced the token that just failed. */
  async function refresh(failedToken?: string): Promise<void> {
    if (failedToken && state.session && state.session.accessToken !== failedToken) return;
    await renew();
  }

  async function accessToken(): Promise<string | null> {
    if (state.session && needsRenewal(state.session, deps.nowSeconds())) await renew();
    return state.session?.accessToken ?? null;
  }

  function signOut() {
    const token = state.session?.accessToken;
    set(null);
    // Best effort: the person is signed out here whether or not Supabase hears about it.
    if (token) void ask("logout", {}, token).catch(() => undefined);
  }

  async function start(): Promise<void> {
    const saved = readSession(storage);
    if (!saved) return set(null);
    state = { loaded: false, session: saved };
    if (!needsRenewal(saved, deps.nowSeconds())) return set(saved);
    try {
      await renew();
    } catch {
      // A rejected token signs out inside renew. On a network failure keep the saved session.
    }
    if (!state.loaded) set(state.session);
  }

  deps.onStorageChange?.(adoptSavedSession);

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start,
    signIn,
    signOut,
    refresh,
    accessToken,
  };
}

export const authStore = createAuthStore(browserDeps());
