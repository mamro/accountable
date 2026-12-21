import { describe, expect, it, vi } from "vitest";
import {
  THEME_CHOICES,
  THEME_STORAGE_KEY,
  applyMode,
  readChoice,
  resolveMode,
  saveChoice,
  watchDevice,
} from "./theme";
import indexHtml from "../../index.html?raw";
import css from "../styles.css?raw";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
  };
}

const throwingStorage = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

describe("the saved choice", () => {
  it("is light when nothing is saved", () => {
    expect(readChoice(memoryStorage())).toBe("light");
  });

  it("is light when the saved value is unknown", () => {
    expect(readChoice(memoryStorage({ [THEME_STORAGE_KEY]: "sepia" }))).toBe("light");
  });

  it("is light when storage throws, and saving does not throw", () => {
    expect(readChoice(throwingStorage)).toBe("light");
    expect(() => saveChoice("dark", throwingStorage)).not.toThrow();
  });

  it("is light when storage is missing", () => {
    expect(readChoice(undefined)).toBe("light");
    expect(() => saveChoice("dark", undefined)).not.toThrow();
  });

  it("reads back each choice that was saved", () => {
    for (const choice of THEME_CHOICES) {
      const storage = memoryStorage();
      saveChoice(choice, storage);
      expect(readChoice(storage)).toBe(choice);
    }
  });

  it("still understands the light and dark saved before System existed", () => {
    expect(readChoice(memoryStorage({ [THEME_STORAGE_KEY]: "dark" }))).toBe("dark");
    expect(readChoice(memoryStorage({ [THEME_STORAGE_KEY]: "light" }))).toBe("light");
  });
});

describe("resolveMode", () => {
  it("keeps light and dark whatever the device prefers", () => {
    expect(resolveMode("light", true)).toBe("light");
    expect(resolveMode("dark", false)).toBe("dark");
  });

  it("makes System follow the device", () => {
    expect(resolveMode("system", true)).toBe("dark");
    expect(resolveMode("system", false)).toBe("light");
  });
});

describe("applying", () => {
  it("sets the mode as the data-theme attribute", () => {
    const attributes: Record<string, string> = {};
    const root = { setAttribute: (name: string, value: string) => (attributes[name] = value) };
    applyMode("dark", root);
    expect(attributes["data-theme"]).toBe("dark");
  });
});

describe("watchDevice", () => {
  it("calls back when the device changes and stops when told to", () => {
    const listeners = new Set<() => void>();
    const media = {
      addEventListener: (_type: "change", listener: () => void) => void listeners.add(listener),
      removeEventListener: (_type: "change", listener: () => void) =>
        void listeners.delete(listener),
    };
    const onChange = vi.fn();
    const stop = watchDevice(media, onChange);
    listeners.forEach((listener) => listener());
    expect(onChange).toHaveBeenCalledTimes(1);
    stop();
    expect(listeners.size).toBe(0);
  });
});

describe("head script", () => {
  it("reads the same storage key as theme.ts", () => {
    expect(indexHtml).toContain(`getItem("${THEME_STORAGE_KEY}")`);
  });

  it("also resolves System before first paint", () => {
    expect(indexHtml).toContain("prefers-color-scheme: dark");
    expect(indexHtml).toContain('"system"');
  });
});

// Contrast, computed from the tokens in styles.css. Light values are unchanged by this work, so a
// pair that falls short in light (error on the bare page, success-text on its tint) is held to the
// rule in dark only.
type Tokens = Record<string, string>;

function tokensIn(block: string): Tokens {
  return Object.fromEntries(
    [...block.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]),
  );
}

function blockAfter(css: string, opener: string): string {
  const start = css.indexOf(opener);
  return css.slice(start, css.indexOf("\n}", start));
}

const light = tokensIn(blockAfter(css, "@theme"));
const dark = { ...light, ...tokensIn(blockAfter(css, '[data-theme="dark"]')) };

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

type Pair = { text: string; on: string; min: number; modes?: ("light" | "dark")[] };

const TEXT = 4.5;
const CONTROL = 3;
const PAIRS: Pair[] = [
  { text: "ink", on: "page", min: TEXT },
  { text: "ink", on: "surface", min: TEXT },
  { text: "ink", on: "raised", min: TEXT },
  { text: "body", on: "page", min: TEXT },
  { text: "body", on: "surface", min: TEXT },
  { text: "body", on: "raised", min: TEXT },
  { text: "muted", on: "surface", min: TEXT },
  { text: "muted", on: "raised", min: TEXT },
  { text: "muted", on: "accent-tint", min: TEXT, modes: ["dark"] },
  // In light mode muted on the page is only for 18 px and up, as the spec says.
  { text: "muted", on: "page", min: TEXT, modes: ["dark"] },
  { text: "accent-text", on: "surface", min: TEXT },
  { text: "accent-text", on: "raised", min: TEXT },
  { text: "accent-text", on: "page", min: TEXT },
  { text: "accent-text", on: "accent-tint", min: TEXT },
  { text: "success-text", on: "surface", min: TEXT },
  { text: "success-text", on: "success-tint", min: TEXT, modes: ["dark"] },
  { text: "error", on: "surface", min: TEXT },
  { text: "error", on: "raised", min: TEXT },
  { text: "error", on: "page", min: TEXT, modes: ["dark"] },
  { text: "on-accent", on: "accent", min: TEXT },
  { text: "on-accent", on: "accent-hover", min: TEXT },
  { text: "on-success", on: "success", min: TEXT },
  { text: "on-error", on: "error", min: TEXT },
  { text: "on-error", on: "error-hover", min: TEXT },
  { text: "accent", on: "page", min: CONTROL },
  { text: "accent", on: "surface", min: CONTROL },
  { text: "accent", on: "raised", min: CONTROL },
  { text: "series-2", on: "page", min: CONTROL },
  { text: "line-strong", on: "surface", min: CONTROL },
  { text: "line-strong", on: "raised", min: CONTROL },
  // Light-mode input borders are the existing look, so only dark is held to the control rule.
  { text: "line-pale", on: "surface", min: CONTROL, modes: ["dark"] },
  { text: "line-pale", on: "raised", min: CONTROL, modes: ["dark"] },
];

describe.each([
  ["light", light],
  ["dark", dark],
] as const)("%s mode contrast", (mode, tokens) => {
  it.each(PAIRS.filter((p) => (p.modes ?? ["light", "dark"]).includes(mode)))(
    "$text on $on reaches $min:1",
    ({ text, on, min }) => {
      expect(tokens[text], `${text} is defined`).toBeDefined();
      expect(tokens[on], `${on} is defined`).toBeDefined();
      expect(contrast(tokens[text], tokens[on])).toBeGreaterThanOrEqual(min);
    },
  );
});
