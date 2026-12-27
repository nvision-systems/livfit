"use client";

import { useState } from "react";
import {
  COUNTRY_CODE_OPTIONS,
  DEFAULT_COUNTRY_CODE,
  isSupabaseConfigured,
  isValidEmail,
  isValidPhone,
  normalizePhone,
  ROLE_MESSAGE_COLORS,
  supabase,
} from "@livfit/lib";
import { LiverCareIcon, toast } from "@livfit/ui";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function PatientSignupPage() {
  const router = useRouter();
  const [role, setRole] = useState<"recipient" | "donor">("recipient");
  const [name, setName] = useState("");
  const [phoneCode, setPhoneCode] = useState(DEFAULT_COUNTRY_CODE);
  const [phone, setPhone] = useState("");
  const [emergencyCode, setEmergencyCode] = useState(DEFAULT_COUNTRY_CODE);
  const [emergencyContact, setEmergencyContact] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !phone.trim() || !emergencyContact.trim() || !email.trim() || !password || !confirmPassword) {
      setError("Please fill in all required fields.");
      return;
    }
    if (!isValidEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    const normalizedPhone = normalizePhone(phone, phoneCode);
    const normalizedEmergency = normalizePhone(emergencyContact, emergencyCode);
    if (!isValidPhone(normalizedPhone) || !isValidPhone(normalizedEmergency)) {
      setError("Please enter valid contact and emergency contact numbers (7–15 digits).");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      if (!isSupabaseConfigured) {
        router.push("/onboarding/setup");
        return;
      }

      const { data, error: authError } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            full_name: name.trim(),
            role,
            phone: normalizedPhone,
            emergency_contact: normalizedEmergency,
          },
        },
      });
      if (authError) {
        setError(authError.message);
        return;
      }

      if (data.session) {
        toast.success("Account created!");
        router.push("/onboarding/setup");
      } else {
        toast.success("Account created! Please check your email to confirm, then sign in.");
        router.push("/login");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div data-role={role} className="relative flex min-h-screen flex-col overflow-hidden bg-background">
      {/* Subtle liver-care corner accent */}
      <LiverCareIcon size={220} className="pointer-events-none absolute -right-12 -top-12 text-primary opacity-[0.08]" />
      <LiverCareIcon size={200} className="pointer-events-none absolute -bottom-12 -left-12 text-primary opacity-[0.06]" />

      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-10">
            <div className="mb-4 flex items-center gap-2.5">
              <LiverCareIcon size={72} className="rounded-2xl shadow-sm" />
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
                LIVfit Care
              </p>
            </div>
            <h1 className="text-[36px] font-medium leading-tight tracking-tight text-primary">
              Create
            </h1>
            <h1 className="text-[36px] font-medium leading-tight tracking-tight text-primary">
              Account
            </h1>
          </div>

          <form onSubmit={handleSignup} className="space-y-7">
            <div className="grid grid-cols-2 gap-2.5">
              {(['recipient', 'donor'] as const).map((option) => {
                const active = role === option;
                const colors = ROLE_MESSAGE_COLORS[option];
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setRole(option)}
                    style={
                      active
                        ? { backgroundColor: colors.badgeBg, borderColor: colors.badgeBg, color: '#FFFFFF' }
                        : { borderColor: colors.border, color: colors.text }
                    }
                    className="h-10 rounded-full border text-sm font-semibold capitalize transition-colors"
                  >
                    {option}
                  </button>
                );
              })}
            </div>

            <div className="border-b border-input pb-2 transition-colors focus-within:border-primary">
              <input
                type="text"
                placeholder="Your name"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-transparent py-1 text-[15px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 border-b border-input pb-2 transition-colors focus-within:border-primary">
              <select
                aria-label="Contact country code"
                value={phoneCode}
                onChange={(e) => setPhoneCode(e.target.value)}
                className="bg-transparent py-1 text-[14px] font-medium text-foreground focus:outline-none"
              >
                {COUNTRY_CODE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <input
                type="tel"
                placeholder="Contact number (e.g. 9876543210) *"
                required
                autoComplete="tel-national"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="flex-1 bg-transparent py-1 text-[15px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 border-b border-input pb-2 transition-colors focus-within:border-primary">
              <select
                aria-label="Emergency contact country code"
                value={emergencyCode}
                onChange={(e) => setEmergencyCode(e.target.value)}
                className="bg-transparent py-1 text-[14px] font-medium text-foreground focus:outline-none"
              >
                {COUNTRY_CODE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <input
                type="tel"
                placeholder="Emergency contact (e.g. 9876500000) *"
                required
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                className="flex-1 bg-transparent py-1 text-[15px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
              />
            </div>

            <div className="border-b border-input pb-2 transition-colors focus-within:border-primary">
              <input
                type="email"
                placeholder="name@example.com"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-transparent py-1 text-[15px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
              />
            </div>

            <div className="border-b border-input pb-2 transition-colors focus-within:border-primary">
              <input
                type="password"
                placeholder="Password"
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-transparent py-1 text-[15px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
              />
            </div>

            <div className="border-b border-input pb-2 transition-colors focus-within:border-primary">
              <input
                type="password"
                placeholder="Confirm password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full bg-transparent py-1 text-[15px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
              />
            </div>

            {error && (
              <p className="text-sm font-medium text-destructive">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex h-12 w-full items-center justify-center rounded-full bg-primary text-[15px] font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating account...
                </span>
              ) : (
                "Sign up"
              )}
            </button>
          </form>

          <p className="mt-8 text-center text-[13px] text-muted-foreground">
            Back to{" "}
            <Link href="/login" className="font-bold text-primary hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
