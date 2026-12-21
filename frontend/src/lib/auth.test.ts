import { describe, expect, it, vi } from "vitest";
import viteConfig from "../../vite.config.ts?raw";
import {
  AuthError,
  NO_CONNECTION,
  SESSION_STORAGE_KEY,
  WRONG_PASSWORD,
  authView,
  createAuthStore,
  needsRenewal,
  readSession,
  saveSession,
  singleFlight,
  type AuthDeps,
  type Session,
} from "./auth";

const session: Session = {
  accessToken: "access-1",
  refreshToken: "refresh-1",
  expiresAt: 10_000,
  email: "ana@example.com",
};

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
    removeItem: (key: string) => {
      delete data[key];
    },
  };
}

const answer = (n: number) => ({
  access_token: `access-${n}`,
  refresh_token: `refresh-${n}`,
  expires_in: 3600,
  user: { email: "ana@example.com" },
});

const reply = (status: number, body: unknown = {}) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

function setup(fetchImpl: (url: string, init: RequestInit) => Promise<Response>, saved?: Session) {
  const storage = memoryStorage(
    saved ? { [SESSION_STORAGE_KEY]: JSON.stringify(saved) } : undefined,
  );
  const fetchMock = vi.fn(fetchImpl);
  let storageChanged = () => {};
  const deps: AuthDeps = {
    fetch: fetchMock as unknown as typeof fetch,
    storage,
    supabaseUrl: "https://example.supabase.test",
    publishableKey: "sb_publishable_test",
    nowSeconds: () => 1000,
    onStorageChange: (callback) => {
      storageChanged = callback;
      return () => {};
    },
  };
  return {
    store: createAuthStore(deps),
    fetchMock,
    storage,
    otherTabSaves: (saved: Session | null) => {
      saveSession(saved, storage);
      storageChanged();
    },
  };
}

describe("authView", () => {
  it("is loading until we know, so the sign-in screen never flashes", () => {
    expect(authView({ loaded: false, session: null })).toBe("loading");
    expect(authView({ loaded: false, session })).toBe("loading");
  });

  it("is signed out with no session and signed in with one", () => {
    expect(authView({ loaded: true, session: null })).toBe("signedOut");
    expect(authView({ loaded: true, session })).toBe("signedIn");
  });
});

describe("the saved session", () => {
  it("reads back what was saved and forgets it when cleared", () => {
    const storage = memoryStorage();
    saveSession(session, storage);
    expect(readSession(storage)).toEqual(session);
    saveSession(null, storage);
    expect(readSession(storage)).toBeNull();
  });

  it("ignores anything that isn't a session", () => {
    expect(readSession(memoryStorage({ [SESSION_STORAGE_KEY]: "{oops" }))).toBeNull();
    expect(readSession(memoryStorage({ [SESSION_STORAGE_KEY]: '{"accessToken":1}' }))).toBeNull();
    expect(readSession(undefined)).toBeNull();
  });

  it("does not throw when storage is blocked", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readSession(blocked)).toBeNull();
    expect(() => saveSession(session, blocked)).not.toThrow();
  });
});

describe("needsRenewal", () => {
  it("is true shortly before the token stops working", () => {
    expect(needsRenewal(session, 9_000)).toBe(false);
    expect(needsRenewal(session, 9_980)).toBe(true);
    expect(needsRenewal(session, 11_000)).toBe(true);
  });
});

describe("singleFlight", () => {
  it("runs once at a time and shares the result", async () => {
    let calls = 0;
    const once = singleFlight(async () => ++calls);
    const [a, b] = await Promise.all([once(), once()]);
    expect([a, b, calls]).toEqual([1, 1, 1]);
    expect(await once()).toBe(2);
  });
});

describe("signing in", () => {
  it("stores the session and sends only the publishable key", async () => {
    const { store, fetchMock, storage } = setup(() => reply(200, answer(1)));
    await store.signIn("ana@example.com", "pw");
    expect(store.getState()).toEqual({
      loaded: true,
      session: {
        accessToken: "access-1",
        refreshToken: "refresh-1",
        expiresAt: 4600,
        email: "ana@example.com",
      },
    });
    expect(readSession(storage)?.accessToken).toBe("access-1");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://example.supabase.test/auth/v1/token?grant_type=password");
    expect((init.headers as Record<string, string>).apikey).toBe("sb_publishable_test");
  });

  it("says the email or password is wrong, without saying which", async () => {
    const { store } = setup(() => reply(400, { error_code: "invalid_credentials" }));
    await expect(store.signIn("ana@example.com", "nope")).rejects.toThrow(WRONG_PASSWORD);
    expect(authView(store.getState())).not.toBe("signedIn");
  });

  it("says when there is no connection", async () => {
    const { store } = setup(() => Promise.reject(new TypeError("offline")));
    await expect(store.signIn("a@b.co", "pw")).rejects.toThrow(NO_CONNECTION);
  });

  it("reports a server failure in plain words", async () => {
    const { store } = setup(() => reply(500));
    await expect(store.signIn("a@b.co", "pw")).rejects.toBeInstanceOf(AuthError);
  });
});

describe("starting up", () => {
  it("is signed out when nothing is saved", async () => {
    const { store } = setup(() => reply(500));
    await store.start();
    expect(authView(store.getState())).toBe("signedOut");
  });

  it("is signed in at once with a saved session that still works", async () => {
    const { store, fetchMock } = setup(() => reply(500), { ...session, expiresAt: 5000 });
    await store.start();
    expect(authView(store.getState())).toBe("signedIn");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("renews a saved session that is about to expire", async () => {
    const { store } = setup(() => reply(200, answer(2)), { ...session, expiresAt: 1010 });
    await store.start();
    expect(store.getState().session?.accessToken).toBe("access-2");
  });

  it("is signed out when the saved session cannot be renewed", async () => {
    const { store, storage } = setup(() => reply(400), { ...session, expiresAt: 900 });
    await store.start();
    expect(authView(store.getState())).toBe("signedOut");
    expect(readSession(storage)).toBeNull();
  });

  it("keeps the saved session when the renewal only failed to connect", async () => {
    const { store } = setup(() => Promise.reject(new TypeError("offline")), {
      ...session,
      expiresAt: 900,
    });
    await store.start();
    expect(authView(store.getState())).toBe("signedIn");
  });
});

describe("renewing", () => {
  it("asks once however many requests need it at the same time", async () => {
    const { store, fetchMock } = setup(() => reply(200, answer(2)), session);
    await store.start();
    fetchMock.mockClear();
    await Promise.all([store.refresh(), store.refresh(), store.refresh()]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("skips the renewal when another request already replaced the failed token", async () => {
    const { store, fetchMock } = setup(() => reply(200, answer(2)), session);
    await store.start();
    await store.refresh("an-older-token");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("signs out when the refresh token is refused", async () => {
    const { store } = setup(() => reply(400), session);
    await store.start();
    await expect(store.refresh()).rejects.toBeInstanceOf(AuthError);
    expect(authView(store.getState())).toBe("signedOut");
  });

  it("hands out the current token, renewing first when it is about to expire", async () => {
    const { store } = setup(() => reply(200, answer(2)), { ...session, expiresAt: 1020 });
    await store.start();
    expect(await store.accessToken()).toBe("access-2");
  });
});

describe("two tabs", () => {
  const renewedElsewhere: Session = {
    accessToken: "access-9",
    refreshToken: "refresh-9",
    expiresAt: 5000,
    email: "ana@example.com",
  };

  it("uses the session another tab already renewed, instead of the used-up refresh token", async () => {
    const { store, fetchMock, storage } = setup(() => reply(400), session);
    await store.start();
    // The other tab renewed and saved, without this tab hearing about it.
    saveSession(renewedElsewhere, storage);
    await store.refresh();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(store.getState().session).toEqual(renewedElsewhere);
  });

  it("renews with the newer refresh token when the other tab's session is also about to expire", async () => {
    const { store, fetchMock, storage } = setup(() => reply(200, answer(2)), session);
    await store.start();
    saveSession({ ...renewedElsewhere, expiresAt: 1010 }, storage);
    await store.refresh();
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toEqual({
      refresh_token: "refresh-9",
    });
  });

  it("follows another tab's renewal at once", async () => {
    const { store, otherTabSaves } = setup(() => reply(400), session);
    await store.start();
    otherTabSaves(renewedElsewhere);
    expect(store.getState().session).toEqual(renewedElsewhere);
  });

  it("signs out when another tab signs out, and tells listeners", async () => {
    const { store, otherTabSaves, fetchMock } = setup(() => reply(204), session);
    await store.start();
    const listener = vi.fn();
    store.subscribe(listener);
    otherTabSaves(null);
    expect(authView(store.getState())).toBe("signedOut");
    expect(listener).toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("ignores storage changes before it knows who is signed in", () => {
    const { store, otherTabSaves } = setup(() => reply(400), session);
    otherTabSaves(renewedElsewhere);
    expect(authView(store.getState())).toBe("loading");
  });
});

describe("signing out", () => {
  it("clears the session at once and tells Supabase on the side", async () => {
    const { store, fetchMock, storage } = setup(() => reply(204), session);
    await store.start();
    store.signOut();
    expect(authView(store.getState())).toBe("signedOut");
    expect(readSession(storage)).toBeNull();
    expect(await store.accessToken()).toBeNull();
    expect(fetchMock.mock.calls[0][0]).toBe("https://example.supabase.test/auth/v1/logout");
  });

  it("notifies whoever is listening", async () => {
    const { store } = setup(() => reply(204), session);
    await store.start();
    const listener = vi.fn();
    store.subscribe(listener);
    store.signOut();
    expect(listener).toHaveBeenCalled();
  });
});

describe("what the browser can see", () => {
  it("only exposes names that start with SUPABASE_, so DATABASE_URL can never reach it", () => {
    const match = viteConfig.match(/envPrefix:\s*\[([^\]]*)\]/);
    expect(match).not.toBeNull();
    const prefixes = (match?.[1].match(/"[^"]*"/g) ?? []).map((p) => p.slice(1, -1));
    expect(prefixes).toEqual(["SUPABASE_"]);
  });
});
