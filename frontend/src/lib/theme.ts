export type ThemeMode = "light" | "dark";
/** What the person picked. System follows the device. */
export type ThemeChoice = ThemeMode | "system";

export const THEME_CHOICES: ThemeChoice[] = ["light", "dark", "system"];

/** The inline script in index.html reads this same key before first paint. */
export const THEME_STORAGE_KEY = "accountable-theme";
/** index.html asks the browser the same question. */
export const DARK_QUERY = "(prefers-color-scheme: dark)";

type SavedStorage = Pick<Storage, "getItem" | "setItem">;

/** Reading `localStorage` itself can throw when a browser blocks storage. */
function browserStorage(): SavedStorage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/** An old "light" or "dark" saved by the earlier toggle means the same thing now. */
export function readChoice(storage: SavedStorage | undefined = browserStorage()): ThemeChoice {
  try {
    const saved = storage?.getItem(THEME_STORAGE_KEY);
    return saved === "dark" || saved === "system" ? saved : "light";
  } catch {
    return "light";
  }
}

export function saveChoice(
  choice: ThemeChoice,
  storage: SavedStorage | undefined = browserStorage(),
) {
  try {
    storage?.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // The choice just isn't remembered.
  }
}

export function resolveMode(choice: ThemeChoice, prefersDark: boolean): ThemeMode {
  if (choice === "system") return prefersDark ? "dark" : "light";
  return choice;
}

export function applyMode(mode: ThemeMode, root: Pick<HTMLElement, "setAttribute">) {
  root.setAttribute("data-theme", mode);
}

function devicePrefersDark(): boolean {
  try {
    return window.matchMedia(DARK_QUERY).matches;
  } catch {
    return false;
  }
}

/** Saves the choice and shows it now. */
export function chooseTheme(choice: ThemeChoice) {
  saveChoice(choice);
  applyMode(resolveMode(choice, devicePrefersDark()), document.documentElement);
}

/** Calls `onChange` whenever the device switches between light and dark. Returns a way to stop. */
export function watchDevice(
  media: {
    addEventListener(type: "change", listener: () => void): void;
    removeEventListener(type: "change", listener: () => void): void;
  },
  onChange: () => void,
): () => void {
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** While the app is open, System follows the device. Other choices ignore it. */
export function followDevice(): () => void {
  try {
    return watchDevice(window.matchMedia(DARK_QUERY), () => {
      const choice = readChoice();
      if (choice === "system")
        applyMode(resolveMode(choice, devicePrefersDark()), document.documentElement);
    });
  } catch {
    return () => undefined;
  }
}
