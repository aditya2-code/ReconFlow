import { useState, type SyntheticEvent } from "react";
import { useAuth } from "../context/AuthContext";
import { Footer } from "./Footer";

export function AuthScreen() {
  const { login, register, loginAsGuest } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [wakingServer, setWakingServer] = useState(false);

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(name, email, password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuest = async () => {
    setError(null);
    setSubmitting(true);
    const timer = setTimeout(() => setWakingServer(true), 3000);
    try {
      await loginAsGuest();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Guest login failed");
    } finally {
      clearTimeout(timer);
      setWakingServer(false);
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <main className="relative z-10 flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Left column: concrete product claim */}
          <div className="md:col-span-6 pt-2">
            <p className="text-xs font-mono uppercase tracking-wider text-brand font-semibold">
              ReconFlow v1.0
            </p>
            <h1 className="text-3xl font-bold tracking-[-0.02em] text-ink mt-2">
              Match gateway settlements against internal orders in seconds.
            </h1>
            <p className="text-sm text-slate mt-3 leading-relaxed">
              Stream-parse Razorpay or Stripe settlement CSVs against your order ledger to
              surface missing payouts, MDR fee overcharges, and duplicate settlements.
            </p>

            <div className="mt-6 pt-6 border-t border-border">
              <button
                type="button"
                onClick={handleGuest}
                disabled={submitting}
                className="w-full sm:w-auto px-5 py-2.5 bg-brand hover:bg-brand-hover text-white text-sm font-medium rounded transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting ? "Opening Demo Workspace..." : "Continue as Guest (Demo Workspace)"}
              </button>
              {wakingServer && (
                <p className="text-xs text-warning mt-2 font-mono">
                  Waking up demo server on Render free tier (~30s on first visit)...
                </p>
              )}
              <p className="text-xs text-slate mt-2 font-mono">
                No signup required. Instant access to reconciliation tools.
              </p>
            </div>
          </div>

          {/* Right column: crisp bordered auth form */}
          <div className="md:col-span-6 bg-surface border border-border rounded p-6">
            <div className="flex gap-4 border-b border-border pb-3 mb-5 text-sm font-medium">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`cursor-pointer pb-1 ${
                  mode === "login" ? "text-ink border-b-2 border-brand" : "text-slate"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`cursor-pointer pb-1 ${
                  mode === "register" ? "text-ink border-b-2 border-brand" : "text-slate"
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 border border-danger/30 bg-danger/5 text-danger text-xs font-mono rounded">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <div>
                  <label className="block text-xs font-medium text-slate mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-border rounded bg-canvas focus:bg-surface focus:outline-none focus:border-brand"
                    placeholder="Aditya Suman"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate mb-1">Work Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-border rounded bg-canvas focus:bg-surface focus:outline-none focus:border-brand"
                  placeholder="finance@company.com"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-border rounded bg-canvas focus:bg-surface focus:outline-none focus:border-brand"
                  placeholder="••••••••"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 bg-ink hover:bg-ink/90 text-white text-sm font-medium rounded transition-colors cursor-pointer disabled:opacity-50"
              >
                {mode === "login" ? "Sign In" : "Create Account"}
              </button>
            </form>
          </div>
        </div>
      </main>

      <div className="relative z-10">
        <Footer />
      </div>
    </div>
  );
}