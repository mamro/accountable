import { NavLink, Outlet } from "react-router-dom";
import { Icon } from "./Icon";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { to: "/", label: "Dashboard", icon: "home", end: true },
  { to: "/organizations", label: "Organizations", icon: "building" },
  { to: "/contacts", label: "Contacts", icon: "users" },
  { to: "/deals", label: "Deals", icon: "briefcase" },
  { to: "/pipeline", label: "Pipeline", icon: "columns" },
];

export function Shell() {
  return (
    <div className="grid min-h-screen grid-cols-[200px_1fr]">
      <aside className="px-3 py-6">
        <div className="px-3 text-xl font-semibold text-ink">Accountable</div>
        <p className="px-3 pb-3 font-serif text-sm italic text-muted">
          Know where every deal stands.
        </p>
        <ThemeToggle />
        <nav aria-label="Main" className="space-y-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2 font-medium no-underline ${
                  isActive
                    ? "bg-accent-tint font-semibold text-accent-text"
                    : "text-body hover:bg-surface/70"
                }`
              }
            >
              <Icon name={item.icon} className="h-[18px] w-[18px]" /> {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 py-6 pl-2 pr-7">
        <Outlet />
      </main>
    </div>
  );
}

export function PageTitle({
  children,
  actions,
}: {
  children: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <h1 className="text-[26px] leading-tight">{children}</h1>
      {actions ? <div className="flex gap-2">{actions}</div> : null}
    </div>
  );
}

export function Loading() {
  return (
    <p className="py-10 text-muted" role="status">
      Loading…
    </p>
  );
}

export function LoadError({ message }: { message: string }) {
  return (
    <p role="alert" className="panel p-4 text-error">
      {message}
    </p>
  );
}
