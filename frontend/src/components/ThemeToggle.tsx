import { useState } from "react";
import { applyMode, readSavedMode, saveMode, toggledMode, toggleLabel } from "../lib/theme";
import { Icon } from "./Icon";

export function ThemeToggle() {
  const [mode, setMode] = useState(readSavedMode);

  function toggle() {
    const next = toggledMode(mode);
    applyMode(next, document.documentElement);
    saveMode(next);
    setMode(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="mb-4 flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1 text-[13px] font-medium text-body hover:text-ink"
    >
      <Icon name={mode === "dark" ? "sun" : "moon"} className="h-4 w-4" />
      {toggleLabel(mode)}
    </button>
  );
}
