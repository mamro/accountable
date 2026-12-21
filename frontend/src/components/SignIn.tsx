import { useState, type FormEvent } from "react";
import { authStore } from "../lib/auth";
import { Field, FormError } from "./Field";

export function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [working, setWorking] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    setWorking(true);
    try {
      await authStore.signIn(email.trim(), password);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Signing in failed. Try again.");
      setWorking(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-4">
      <form onSubmit={submit} className="panel w-full max-w-sm p-8" aria-label="Sign in">
        <h1 className="text-2xl font-semibold">Accountable</h1>
        <p className="mb-6 font-serif text-sm italic text-muted">Know where every deal stands.</p>
        <div className="space-y-4">
          <Field label="Email">
            <input
              className="field-input"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field label="Password">
            <input
              className="field-input"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
        </div>
        <FormError message={error} />
        <button
          type="submit"
          className="btn btn-primary mt-5 w-full justify-center"
          disabled={working}
        >
          {working ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
