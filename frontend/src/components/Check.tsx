import * as Checkbox from "@radix-ui/react-checkbox";
import { Icon } from "./Icon";

export function Check({
  checked,
  onChange,
  label,
  id,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  id?: string;
}) {
  return (
    <Checkbox.Root
      id={id}
      checked={checked}
      onCheckedChange={(v) => onChange(v === true)}
      aria-label={label}
      className="flex h-5 w-5 flex-none items-center justify-center rounded-md border border-line-strong bg-surface data-[state=checked]:border-success data-[state=checked]:bg-success"
    >
      <Checkbox.Indicator className="text-on-success">
        <Icon name="check" className="h-3.5 w-3.5" />
      </Checkbox.Indicator>
    </Checkbox.Root>
  );
}
