"use client";

import { useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { isSupabaseConfigured, login, supabase } from "@livfit/lib";
import { toast } from "../toaster";

export interface LoginFormProps {
  onSuccessRedirect?: string;
  allowSignup?: boolean;
  type?: "patient" | "staff";
}

export function LoginForm({
  onSuccessRedirect = "/",
  allowSignup = true,
  type = "patient",
}: LoginFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      if (isSupabaseConfigured) {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (authError) {
          setError(authError.message);
          setLoading(false);
          return;
        }
        toast.success("Welcome back!");
        window.location.href = onSuccessRedirect;
        return;
      }

      const result = await login(normalizedEmail, password);
      if (result) {
        toast.success(`Welcome back! Authorized as ${result.user.app_metadata?.role || "User"}`);
        window.location.href = onSuccessRedirect;
        return;
      }
      setLoading(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Invalid credentials");
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md">
      <form onSubmit={handleLogin} className="space-y-7">
        {/* Underline Email Field */}
        <div className="border-b border-input pb-2 transition-colors focus-within:border-primary">
          <input
            id="email"
            type="email"
            placeholder={type === "staff" ? "Work email" : "Email"}
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-transparent py-1 text-[15px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
          />
        </div>

        {/* Underline Password Field + Eye Toggle + Inline Forgot? */}
        <div className="flex items-center border-b border-input pb-2 transition-colors focus-within:border-primary">
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            placeholder="Password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="flex-1 bg-transparent py-1 text-[15px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="mr-3 p-1 text-muted-foreground transition-colors hover:text-foreground"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => router.push("/forgot-password")}
            className="text-[13px] font-semibold text-primary hover:underline"
          >
            Forgot?
          </button>
        </div>

        {error && (
          <p className="text-sm font-medium text-destructive">{error}</p>
        )}

        {/* Pill Primary Button */}
        <button
          type="submit"
          disabled={loading}
          className="flex h-12 w-full items-center justify-center rounded-full bg-primary text-[15px] font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in...
            </span>
          ) : (
            "Sign in"
          )}
        </button>
      </form>

      {type === "patient" && (
        <div className="mt-4 space-y-4">
          <p className="text-center text-xs font-medium text-muted-foreground">or</p>

          <button
            type="button"
            onClick={() =>
              toast.info("Enable Google OAuth in Supabase Auth to activate this button.")
            }
            className="flex h-12 w-full items-center justify-center rounded-full border border-border bg-secondary text-[15px] font-semibold text-primary transition-opacity hover:opacity-90"
          >
            Sign in with Google
          </button>

          {allowSignup && (
            <p className="pt-4 text-center text-[13px] text-muted-foreground">
              Create account?{" "}
              <button
                type="button"
                onClick={() => router.push("/signup")}
                className="font-bold text-primary hover:underline"
              >
                Sign up
              </button>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
