import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { authStore, authView } from "../lib/auth";
import { SignIn } from "./SignIn";

function useAuthState() {
  return useSyncExternalStore(authStore.subscribe, authStore.getState);
}

/** Who is signed in and how to sign out, for the user menu. */
export function useAuth(): { email: string; signOut: () => void } {
  const { session } = useAuthState();
  return { email: session?.email ?? "", signOut: authStore.signOut };
}

/** Shows the app only to a signed-in person. Signing out forgets everything the app had loaded. */
export function AuthGate({ children }: { children: ReactNode }) {
  const state = useAuthState();
  const queryClient = useQueryClient();
  const view = authView(state);

  useEffect(() => {
    void authStore.start();
  }, []);

  useEffect(() => {
    if (view === "signedOut") queryClient.clear();
  }, [view, queryClient]);

  if (view === "loading")
    return (
      <p className="p-10 text-muted" role="status">
        Loading…
      </p>
    );
  return view === "signedIn" ? children : <SignIn />;
}
