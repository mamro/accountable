export type ThemeMode = "light" | "dark";

/** The inline script in index.html reads this same key before first paint. */
export const THEME_STORAGE_KEY = "accountable-theme";

type SavedStorage = Pick<Storage, "getItem" | "setItem">;

/** Reading `localStorage` itself can throw when a browser blocks storage. */
function browserStorage(): SavedStorage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function readSavedMode(storage: SavedStorage | undefined = browserStorage()): ThemeMode {
  try {
    return storage?.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function saveMode(mode: ThemeMode, storage: SavedStorage | undefined = browserStorage()) {
  try {
    storage?.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // The mode just isn't remembered.
  }
}

export function toggledMode(mode: ThemeMode): ThemeMode {
  return mode === "dark" ? "light" : "dark";
}

export function applyMode(mode: ThemeMode, root: Pick<HTMLElement, "setAttribute">) {
  root.setAttribute("data-theme", mode);
}

export function toggleLabel(mode: ThemeMode): string {
  return `Switch to ${toggledMode(mode)} mode`;
}
