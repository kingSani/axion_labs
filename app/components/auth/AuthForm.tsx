"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { getRedirectTarget } from "@/lib/auth/redirect";

type AuthMode = "signin" | "signup";
type Field = "name" | "email" | "password";
type AuthView = "form" | "verify" | "verified" | "reset";
type VerifyReason = "signup" | "unverified_signin" | "google_link" | "manual";

type AuthFormProps = {
  mode: AuthMode;
};

type FormValues = {
  name: string;
  email: string;
  password: string;
};

const initialValues: FormValues = {
  name: "",
  email: "",
  password: "",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateField(
  field: Field,
  value: string,
  enforcePasswordStrength: boolean,
): string {
  switch (field) {
    case "name":
      if (!value.trim()) return "Please enter your name";
      if (value.trim().length < 2) return "Name must be at least 2 characters";
      if (!/^[\p{L}][\p{L}\p{M}\s.'’-]*$/u.test(value.trim())) {
        return "Please enter a valid name";
      }
      return "";

    case "email":
      if (!value.trim()) return "Please enter your email address";
      if (!EMAIL_RE.test(value.trim())) {
        return "Please enter a valid email address";
      }
      return "";

    case "password":
      if (!value) return "Please enter your password";
      if (!enforcePasswordStrength) return "";
      if (value.length < 8) return "Password must be at least 8 characters";
      if (!/[a-z]/.test(value)) return "Include at least one lowercase letter";
      if (!/[A-Z]/.test(value)) return "Include at least one uppercase letter";
      if (!/[0-9]/.test(value)) return "Include at least one number";
      return "";
  }
}

function getPasswordStrength(password: string): number {
  const checks = [
    password.length >= 8,
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ];
  return checks.filter(Boolean).length;
}

function isUnverifiedEmailError(error: {
  code?: string | null;
  message?: string | null;
}): boolean {
  const haystack = `${error.code ?? ""} ${error.message ?? ""}`.toLowerCase();
  return haystack.includes("verif") && haystack.includes("email");
}

function BrandHeader({ showBackLink = false }: { showBackLink?: boolean }) {
  return (
    <div className="mb-5">
      <Link href="/" className="inline-flex min-h-10 items-center">
        <Image
          src="/axion-light.svg"
          alt="Axion Labs"
          width={40}
          height={40}
          preload
          className="h-8 w-8"
        />
      </Link>
      {showBackLink && (
        <div>
          <Link
            href="/"
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 transition hover:text-orange-600"
          >
            <ArrowLeft size={14} /> Back to home
          </Link>
        </div>
      )}
    </div>
  );
}

export default function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isSignup = mode === "signup";

  const nextParam =
    searchParams.get("next") ??
    searchParams.get("redirect") ??
    searchParams.get("callbackUrl");
  const errorParam = searchParams.get("error");
  const redirectTo = getRedirectTarget(nextParam);
  const authQuery = nextParam
    ? `?next=${encodeURIComponent(nextParam)}`
    : "";

  const { data: session, isPending: sessionPending } = authClient.useSession();
  const [hasResolvedInitialSession, setHasResolvedInitialSession] =
    useState(false);

  const [view, setView] = useState<AuthView>("form");
  const [verifyReason, setVerifyReason] = useState<VerifyReason>("signup");

  const [values, setValues] = useState<FormValues>(initialValues);
  const [touched, setTouched] = useState<Record<Field, boolean>>({
    name: false,
    email: false,
    password: false,
  });
  const [errors, setErrors] = useState<Record<Field, string>>({
    name: "",
    email: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [statusNotice, setStatusNotice] = useState("");
  const [shake, setShake] = useState(false);

  // Shared OTP state for email verification & password reset
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpMessage, setOtpMessage] = useState("");
  const [otpIsError, setOtpIsError] = useState(false);

  // Password reset fields
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);

  useEffect(() => {
    if (!sessionPending) {
      setHasResolvedInitialSession(true);
    }

    if (
      !sessionPending &&
      session &&
      view === "form" &&
      !submitting
    ) {
      router.replace(redirectTo);
    }
  }, [session, sessionPending, view, submitting, redirectTo, router]);

  useEffect(() => {
    if (errorParam === "account_not_linked") {
      setVerifyReason("google_link");
      setView("verify");
      setOtpSent(false);
      setOtpIsError(true);
      setOtpMessage(
        "An Axion Labs account already exists for this email. Verify your email address first, then sign in with Google again.",
      );
    }
  }, [errorParam]);

  function triggerShake() {
    setShake(false);
    requestAnimationFrame(() => setShake(true));
    window.setTimeout(() => setShake(false), 400);
  }

  function updateField(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));

    if (touched[field]) {
      setErrors((current) => ({
        ...current,
        [field]: validateField(field, value, isSignup),
      }));
    }

    setServerError("");
    setStatusNotice("");
  }

  function handleBlur(field: Field) {
    setTouched((current) => ({ ...current, [field]: true }));
    setErrors((current) => ({
      ...current,
      [field]: validateField(field, values[field], isSignup),
    }));
  }

  async function handleGoogleSignIn() {
    setServerError("");
    setStatusNotice("");
    setSubmitting(true);
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: redirectTo,
      });
      if (result.error) {
        setServerError(
          result.error.message || "Google sign-in could not start.",
        );
        setSubmitting(false);
      }
    } catch (error) {
      setServerError(
        error instanceof Error
          ? error.message
          : "Google sign-in could not start.",
      );
      setSubmitting(false);
    }
  }

  async function sendOtp(
    emailInput: string,
    type: "email-verification" | "forget-password",
  ): Promise<boolean> {
    const email = emailInput.trim().toLowerCase();
    if (!email || !EMAIL_RE.test(email)) {
      setOtpIsError(true);
      setOtpMessage("Enter a valid email address.");
      return false;
    }

    setOtpBusy(true);
    setOtpIsError(false);
    setOtpMessage("");
    try {
      const { error } = await authClient.emailOtp.sendVerificationOtp({
        email,
        type,
      });
      if (error) {
        setOtpIsError(true);
        setOtpMessage(error.message || "Could not send a verification code.");
        return false;
      }
      setOtpEmail(email);
      setOtpSent(true);
      setOtpIsError(false);
      setOtpMessage("A new code has been sent to your email.");
      return true;
    } catch (error) {
      setOtpIsError(true);
      setOtpMessage(
        error instanceof Error
          ? error.message
          : "Could not send a verification code.",
      );
      return false;
    } finally {
      setOtpBusy(false);
    }
  }

  async function handleVerifyEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = otpEmail.trim().toLowerCase();
    const otp = otpCode.trim();

    if (!email || !EMAIL_RE.test(email)) {
      setOtpIsError(true);
      setOtpMessage("Enter a valid email address.");
      return;
    }
    if (!otp) {
      setOtpIsError(true);
      setOtpMessage("Enter the verification code from your email.");
      return;
    }

    setOtpBusy(true);
    setOtpIsError(false);
    setOtpMessage("");
    try {
      const { error, data } = await authClient.emailOtp.verifyEmail({
        email,
        otp,
      });
      if (error) {
        setOtpIsError(true);
        setOtpMessage(error.message || "That code could not be verified.");
        return;
      }

      if (verifyReason === "google_link") {
        setView("form");
        setValues((current) => ({ ...current, email }));
        setStatusNotice(
          "Email verified. You can now continue with Google or sign in with your password.",
        );
        return;
      }

      if (data?.token) {
        router.replace(redirectTo);
        router.refresh();
        return;
      }

      setView("verified");
    } catch (error) {
      setOtpIsError(true);
      setOtpMessage(
        error instanceof Error
          ? error.message
          : "That code could not be verified.",
      );
    } finally {
      setOtpBusy(false);
    }
  }

  async function handleResetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = otpEmail.trim().toLowerCase();
    const otp = otpCode.trim();

    if (!otpSent) {
      await sendOtp(email, "forget-password");
      return;
    }

    if (!otp) {
      setOtpIsError(true);
      setOtpMessage("Enter the reset code from your email.");
      return;
    }

    const passwordError = validateField("password", newPassword, true);
    if (passwordError) {
      setOtpIsError(true);
      setOtpMessage(passwordError);
      return;
    }

    setOtpBusy(true);
    setOtpIsError(false);
    setOtpMessage("");
    try {
      const { error } = await authClient.emailOtp.resetPassword({
        email,
        otp,
        password: newPassword,
      });
      if (error) {
        setOtpIsError(true);
        setOtpMessage(error.message || "Could not reset your password.");
        return;
      }

      setView("form");
      setNewPassword("");
      setOtpCode("");
      setOtpSent(false);
      setValues((current) => ({ ...current, email, password: "" }));
      setStatusNotice(
        "Your password has been updated. Sign in with your new password.",
      );
    } catch (error) {
      setOtpIsError(true);
      setOtpMessage(
        error instanceof Error
          ? error.message
          : "Could not reset your password.",
      );
    } finally {
      setOtpBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError("");
    setStatusNotice("");

    const fields: Field[] = isSignup
      ? ["name", "email", "password"]
      : ["email", "password"];

    const nextErrors = { ...errors };
    for (const field of fields) {
      nextErrors[field] = validateField(field, values[field], isSignup);
    }

    setErrors(nextErrors);
    setTouched((current) => ({
      ...current,
      name: isSignup || current.name,
      email: true,
      password: true,
    }));

    if (fields.some((field) => nextErrors[field])) {
      triggerShake();
      return;
    }

    const normalizedEmail = values.email.trim().toLowerCase();
    setSubmitting(true);

    try {
      const result = isSignup
        ? await authClient.signUp.email({
            name: values.name.trim(),
            email: normalizedEmail,
            password: values.password,
          })
        : await authClient.signIn.email({
            email: normalizedEmail,
            password: values.password,
          });

      if (result.error) {
        if (!isSignup && isUnverifiedEmailError(result.error)) {
          setOtpEmail(normalizedEmail);
          setOtpCode("");
          setOtpSent(false);
          setVerifyReason("unverified_signin");
          setView("verify");
          await sendOtp(normalizedEmail, "email-verification");
          return;
        }

        setServerError(
          result.error.message || "Authentication failed. Please try again.",
        );
        triggerShake();
        return;
      }

      if (isSignup) {
        // Neon Auth sends the initial verification OTP automatically when
        // "Require email verification" is enabled; don't double-send here.
        setOtpEmail(normalizedEmail);
        setOtpCode("");
        setOtpSent(true);
        setOtpIsError(false);
        setOtpMessage("");
        setVerifyReason("signup");
        setView("verify");
        return;
      }

      router.replace(redirectTo);
      router.refresh();
    } catch (error) {
      setServerError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
      );
      triggerShake();
    } finally {
      setSubmitting(false);
    }
  }

  function openManualVerify() {
    setOtpEmail(values.email.trim().toLowerCase());
    setOtpCode("");
    setOtpSent(false);
    setOtpIsError(false);
    setOtpMessage("");
    setVerifyReason("manual");
    setView("verify");
  }

  function openForgotPassword() {
    setOtpEmail(values.email.trim().toLowerCase());
    setOtpCode("");
    setNewPassword("");
    setOtpSent(false);
    setOtpIsError(false);
    setOtpMessage("");
    setView("reset");
  }

  const passwordStrength = getPasswordStrength(values.password);
  const newPasswordStrength = getPasswordStrength(newPassword);

  if (
    (session && view === "form" && !submitting) ||
    (sessionPending && !hasResolvedInitialSession)
  ) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-300 border-t-orange-500" />
      </div>
    );
  }

  if (view === "verify") {
    const canEditEmail = verifyReason !== "signup";
    const description =
      verifyReason === "signup"
        ? `Enter the verification code sent to ${otpEmail} to finish creating your account.`
        : verifyReason === "google_link"
          ? "Verify your existing Axion Labs email address so Google can be linked to your account."
          : verifyReason === "unverified_signin"
            ? `Your email (${otpEmail}) must be verified before you can sign in.`
            : "Enter your account email to receive a one-time verification code.";

    return (
      <section className="flex w-full max-w-[390px] flex-col justify-center px-5 py-6 sm:px-8 sm:py-4 lg:px-5 xl:px-8">
        <BrandHeader />
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-orange-600">
          Email verification
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
          Verify your email
        </h1>
        <p className="mt-2 text-sm leading-5 text-zinc-600">{description}</p>

        <form onSubmit={handleVerifyEmail} className="mt-4 space-y-3.5" noValidate>
          {canEditEmail && (
            <div>
              <label
                htmlFor="verify-email"
                className="mb-1.5 block text-xs font-medium text-zinc-700"
              >
                Email address
              </label>
              <input
                id="verify-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={otpEmail}
                onChange={(event) => setOtpEmail(event.target.value)}
                className="h-11 w-full rounded-lg border border-zinc-200 bg-white px-3.5 text-sm text-zinc-900 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
              />
            </div>
          )}

          {otpSent && (
            <div>
              <label
                htmlFor="verify-otp"
                className="mb-1.5 block text-xs font-medium text-zinc-700"
              >
                Verification code
              </label>
              <input
                id="verify-otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="Enter verification code"
                value={otpCode}
                onChange={(event) => setOtpCode(event.target.value)}
                className="h-11 w-full rounded-lg border border-zinc-200 bg-white px-3.5 text-sm text-zinc-900 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
              />
            </div>
          )}

          {otpMessage && (
            <p
              role={otpIsError ? "alert" : "status"}
              className={`rounded-lg px-3 py-2 text-xs ${
                otpIsError
                  ? "bg-red-50 text-red-700"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {otpMessage}
            </p>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            {otpSent && (
              <button
                type="submit"
                disabled={otpBusy}
                className="min-h-10 rounded-lg bg-zinc-950 px-5 py-2 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:opacity-60"
              >
                {otpBusy ? "Verifying..." : "Verify email"}
              </button>
            )}
            <button
              type="button"
              onClick={() => void sendOtp(otpEmail, "email-verification")}
              disabled={otpBusy}
              className={`min-h-10 rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${
                otpSent
                  ? "border border-zinc-300 text-zinc-800 hover:border-zinc-400"
                  : "bg-zinc-950 text-white hover:bg-orange-600"
              }`}
            >
              {otpBusy
                ? "Please wait..."
                : otpSent
                  ? "Resend code"
                  : "Send verification code"}
            </button>
          </div>
        </form>

        <button
          type="button"
          onClick={() => {
            setView("form");
            setOtpMessage("");
          }}
          className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 transition hover:text-orange-600"
        >
          <ArrowLeft size={14} /> Back to {isSignup ? "sign up" : "sign in"}
        </button>
      </section>
    );
  }

  if (view === "verified") {
    return (
      <section className="flex w-full max-w-[390px] flex-col justify-center px-5 py-6 sm:px-8 sm:py-4 lg:px-5 xl:px-8">
        <BrandHeader />
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-emerald-600">
          Verified
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
          Email verified
        </h1>
        <p className="mt-2 text-sm leading-5 text-zinc-600">
          Your account is ready. Sign in with your email and password to
          continue.
        </p>
        <Link
          href={`/auth/signin${authQuery}`}
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
        >
          Go to sign in
        </Link>
      </section>
    );
  }

  if (view === "reset") {
    return (
      <section className="flex w-full max-w-[390px] flex-col justify-center px-5 py-6 sm:px-8 sm:py-4 lg:px-5 xl:px-8">
        <BrandHeader />
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-orange-600">
          Account recovery
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
          Reset your password
        </h1>
        <p className="mt-2 text-sm leading-5 text-zinc-600">
          {otpSent
            ? `Enter the code sent to ${otpEmail} and choose a new password.`
            : "Enter your account email and we'll send you a one-time reset code."}
        </p>

        <form
          onSubmit={handleResetPassword}
          className="mt-4 space-y-3.5"
          noValidate
        >
          <div>
            <label
              htmlFor="reset-email"
              className="mb-1.5 block text-xs font-medium text-zinc-700"
            >
              Email address
            </label>
            <input
              id="reset-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={otpEmail}
              onChange={(event) => setOtpEmail(event.target.value)}
              disabled={otpSent}
              className="h-11 w-full rounded-lg border border-zinc-200 bg-white px-3.5 text-sm text-zinc-900 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100 disabled:bg-zinc-50 disabled:text-zinc-500"
            />
          </div>

          {otpSent && (
            <>
              <div>
                <label
                  htmlFor="reset-otp"
                  className="mb-1.5 block text-xs font-medium text-zinc-700"
                >
                  Reset code
                </label>
                <input
                  id="reset-otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="Enter code from email"
                  value={otpCode}
                  onChange={(event) => setOtpCode(event.target.value)}
                  className="h-11 w-full rounded-lg border border-zinc-200 bg-white px-3.5 text-sm text-zinc-900 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                />
              </div>

              <div>
                <label
                  htmlFor="reset-password"
                  className="mb-1.5 block text-xs font-medium text-zinc-700"
                >
                  New password
                </label>
                <div className="relative flex items-center">
                  <input
                    id="reset-password"
                    type={showNewPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Create a new password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    className="h-11 w-full rounded-lg border border-zinc-200 bg-white px-3.5 pr-16 text-sm text-zinc-900 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((c) => !c)}
                    aria-label={
                      showNewPassword ? "Hide password" : "Show password"
                    }
                    className="absolute right-1.5 flex h-9 items-center justify-center rounded-md px-2.5 text-xs font-medium text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900"
                  >
                    {showNewPassword ? "Hide" : "Show"}
                  </button>
                </div>
                {newPassword.length > 0 && (
                  <div className="mt-2">
                    <div className="mb-1.5 flex gap-1">
                      {Array.from({ length: 5 }).map((_, index) => (
                        <div
                          key={index}
                          className={`h-1 flex-1 rounded-full transition ${
                            index < newPasswordStrength
                              ? newPasswordStrength <= 2
                                ? "bg-red-400"
                                : newPasswordStrength <= 4
                                  ? "bg-amber-400"
                                  : "bg-emerald-500"
                              : "bg-zinc-200"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {otpMessage && (
            <p
              role={otpIsError ? "alert" : "status"}
              className={`rounded-lg px-3 py-2 text-xs ${
                otpIsError
                  ? "bg-red-50 text-red-700"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {otpMessage}
            </p>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="submit"
              disabled={otpBusy}
              className="min-h-11 flex-1 rounded-lg bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:opacity-60"
            >
              {otpBusy
                ? "Please wait..."
                : otpSent
                  ? "Update password"
                  : "Send reset code"}
            </button>
            {otpSent && (
              <button
                type="button"
                onClick={() => void sendOtp(otpEmail, "forget-password")}
                disabled={otpBusy}
                className="min-h-11 rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 transition hover:border-zinc-400 disabled:opacity-60"
              >
                Resend
              </button>
            )}
          </div>
        </form>

        <button
          type="button"
          onClick={() => {
            setView("form");
            setOtpMessage("");
          }}
          className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 transition hover:text-orange-600"
        >
          <ArrowLeft size={14} /> Back to sign in
        </button>
      </section>
    );
  }

  const inputClass = (field: Field) => {
    const hasError = touched[field] && Boolean(errors[field]);
    const isValid = touched[field] && !errors[field] && Boolean(values[field]);

    return [
      "h-11 w-full rounded-lg border bg-white px-3.5 text-sm text-zinc-900 outline-none transition",
      "placeholder:text-zinc-400 focus:ring-4",
      hasError
        ? "border-red-400 focus:border-red-400 focus:ring-red-100"
        : isValid
          ? "border-emerald-400 focus:border-emerald-400 focus:ring-emerald-100"
          : "border-zinc-200 focus:border-orange-400 focus:ring-orange-100",
    ].join(" ");
  };

  return (
    <section className="flex w-full max-w-[390px] flex-col justify-center px-5 py-6 sm:px-8 sm:py-4 lg:px-5 xl:px-8">
      <BrandHeader showBackLink />

      <div className="mb-5">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-orange-600">
          {isSignup ? "Get started" : "Welcome back"}
        </p>

        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
          {isSignup ? "Create your account" : "Sign in to Axion"}
        </h1>

        <p className="mt-2 text-xs leading-5 text-zinc-500 sm:text-sm">
          {isSignup
            ? "Manage your orders and engineering projects."
            : "Access your orders, saved products and projects."}
        </p>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="auth-fade-in mb-4 rounded-lg bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700"
        >
          {statusNotice}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className={shake ? "auth-shake" : ""}
      >
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={submitting}
          className="mb-4 flex min-h-11 w-full items-center justify-center gap-3 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-800 transition hover:border-zinc-300 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span
            aria-hidden="true"
            className="text-base font-bold text-blue-600"
          >
            G
          </span>
          Continue with Google
        </button>

        <div className="mb-4 flex items-center gap-3 text-[10px] uppercase tracking-widest text-zinc-400">
          <span className="h-px flex-1 bg-zinc-200" />
          or with email
          <span className="h-px flex-1 bg-zinc-200" />
        </div>

        {isSignup && (
          <div className="mb-3.5">
            <label
              htmlFor="name"
              className="mb-1.5 block text-xs font-medium text-zinc-700"
            >
              Full name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Your full name"
              value={values.name}
              onChange={(event) => updateField("name", event.target.value)}
              onBlur={() => handleBlur("name")}
              className={inputClass("name")}
              aria-invalid={Boolean(touched.name && errors.name)}
            />
            {touched.name && errors.name && (
              <p className="auth-fade-in mt-1 text-[11px] text-red-600">
                {errors.name}
              </p>
            )}
          </div>
        )}

        <div className="mb-3.5">
          <label
            htmlFor="email"
            className="mb-1.5 block text-xs font-medium text-zinc-700"
          >
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={values.email}
            onChange={(event) => updateField("email", event.target.value)}
            onBlur={() => handleBlur("email")}
            className={inputClass("email")}
            aria-invalid={Boolean(touched.email && errors.email)}
          />
          {touched.email && errors.email && (
            <p className="auth-fade-in mt-1 text-[11px] text-red-600">
              {errors.email}
            </p>
          )}
        </div>

        <div className="mb-4">
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="password"
              className="block text-xs font-medium text-zinc-700"
            >
              Password
            </label>
            {!isSignup && (
              <button
                type="button"
                onClick={openForgotPassword}
                className="text-xs font-semibold text-orange-600 transition hover:text-orange-700"
              >
                Forgot password?
              </button>
            )}
          </div>

          <div className="relative flex items-center">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={isSignup ? "new-password" : "current-password"}
              placeholder={
                isSignup ? "Create a password" : "Enter your password"
              }
              value={values.password}
              onChange={(event) => updateField("password", event.target.value)}
              onBlur={() => handleBlur("password")}
              className={`${inputClass("password")} pr-16`}
              aria-invalid={Boolean(touched.password && errors.password)}
            />

            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-1.5 flex h-9 items-center justify-center rounded-md px-2.5 text-xs font-medium text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>

          {touched.password && errors.password && (
            <p className="auth-fade-in mt-1 text-[11px] text-red-600">
              {errors.password}
            </p>
          )}

          {isSignup && values.password.length > 0 && (
            <div className="mt-2">
              <div className="mb-1.5 flex gap-1">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div
                    key={index}
                    className={`h-1 flex-1 rounded-full transition ${
                      index < passwordStrength
                        ? passwordStrength <= 2
                          ? "bg-red-400"
                          : passwordStrength <= 4
                            ? "bg-amber-400"
                            : "bg-emerald-500"
                        : "bg-zinc-200"
                    }`}
                  />
                ))}
              </div>
              <p className="text-[10px] text-zinc-400">
                {passwordStrength <= 2
                  ? "Weak password"
                  : passwordStrength <= 4
                    ? "Good password"
                    : "Strong password"}
              </p>
            </div>
          )}
        </div>

        {serverError && (
          <div
            role="alert"
            className="auth-fade-in mb-3 rounded-lg bg-red-50 px-3 py-2.5 text-xs text-red-700"
          >
            {serverError}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="flex min-h-11 w-full items-center justify-center rounded-lg bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              {isSignup ? "Creating account..." : "Signing in..."}
            </span>
          ) : isSignup ? (
            "Create account"
          ) : (
            "Sign in"
          )}
        </button>
      </form>

      {!isSignup && (
        <button
          type="button"
          onClick={openManualVerify}
          className="mt-4 w-full text-center text-xs font-semibold text-orange-600 transition hover:text-orange-700"
        >
          Need to verify your email address?
        </button>
      )}

      <p className="mt-5 text-center text-xs text-zinc-500">
        {isSignup ? "Already have an account?" : "New to Axion Labs?"}{" "}
        <Link
          href={`${isSignup ? "/auth/signin" : "/auth/signup"}${authQuery}`}
          className="inline-block py-1 font-semibold text-zinc-950 transition hover:text-orange-600"
        >
          {isSignup ? "Sign in" : "Create an account"}
        </Link>
      </p>

      <p className="mt-4 text-center text-[10px] leading-4 text-zinc-400">
        By continuing, you agree to Axion Labs&apos;{" "}
        <Link
          href="/terms"
          className="underline underline-offset-2 transition hover:text-orange-600"
        >
          Terms &amp; Conditions
        </Link>{" "}
        and{" "}
        <Link
          href="/privacy"
          className="underline underline-offset-2 transition hover:text-orange-600"
        >
          Privacy Policy
        </Link>
        .
      </p>
    </section>
  );
}
