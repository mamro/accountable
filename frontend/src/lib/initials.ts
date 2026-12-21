const NAME_SEPARATORS = /[._-]+/;

const firstLetter = (word: string) => Array.from(word)[0] ?? "";

/** `ana.lopez@example.com` is AL, `ana@example.com` is AN. */
export function initials(email: string): string {
  const parts = (email.split("@")[0] ?? "").split(NAME_SEPARATORS).filter(Boolean);
  const letters =
    parts.length >= 2
      ? firstLetter(parts[0]) + firstLetter(parts[1])
      : Array.from(parts[0] ?? "")
          .slice(0, 2)
          .join("");
  return letters.toUpperCase() || "?";
}
