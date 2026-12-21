import * as Menu from "@radix-ui/react-dropdown-menu";
import { useState } from "react";
import { chooseTheme, readChoice, THEME_CHOICES, type ThemeChoice } from "../lib/theme";
import { initials } from "../lib/initials";
import { useAuth } from "./AuthGate";
import { Icon } from "./Icon";

const CHOICE: Record<ThemeChoice, { label: string; icon: string }> = {
  light: { label: "Light", icon: "sun" },
  dark: { label: "Dark", icon: "moon" },
  system: { label: "System", icon: "monitor" },
};

const ITEM =
  "flex cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 py-1.5 text-body outline-none data-[highlighted]:bg-accent-tint data-[highlighted]:text-ink";

export function UserMenu() {
  const { email, signOut } = useAuth();
  const [choice, setChoice] = useState(readChoice);

  function choose(value: string) {
    const next = value as ThemeChoice;
    chooseTheme(next);
    setChoice(next);
  }

  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          className="grid h-9 w-9 flex-none place-items-center rounded-full bg-accent text-sm font-semibold text-on-accent hover:bg-accent-hover"
        >
          {initials(email)}
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={8}
          className="panel z-30 min-w-56 bg-raised p-1.5 shadow-lifted"
        >
          <Menu.Label className="break-all px-2.5 py-1.5 text-sm font-semibold text-ink">
            {email}
          </Menu.Label>
          <Menu.Separator className="my-1 h-px bg-hairline" />
          <Menu.Label className="px-2.5 pb-0.5 pt-1 text-xs font-semibold uppercase tracking-wide text-muted">
            Theme
          </Menu.Label>
          <Menu.RadioGroup value={choice} onValueChange={choose}>
            {THEME_CHOICES.map((value) => (
              <Menu.RadioItem key={value} value={value} className={ITEM}>
                <Icon name={CHOICE[value].icon} className="h-4 w-4" />
                <span className="flex-1">{CHOICE[value].label}</span>
                <Menu.ItemIndicator>
                  <Icon name="check" className="h-4 w-4 text-accent" />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
          <Menu.Separator className="my-1 h-px bg-hairline" />
          <Menu.Item className={ITEM} onSelect={signOut}>
            Sign out
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
