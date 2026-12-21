"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { getRedirectTarget } from "@/lib/auth/redirect";
import { useSearchParams } from "next/navigation";

type AuthMode = "signin" | "signup";
type Field = "name" | "email" | "password";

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

function validateField(field: Field, value: string): string {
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
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
        return "Please enter a valid email address";
      }
      return "";

    case "password":
      if (!value) return "Please enter your password";
      if (value.length < 8) return "Password must be at least 8 characters";
      if (!/[a-z]/.test(value)) return "Include at least one lowercase letter";
      if (!/[A-Z]/.test(value)) return "Include at least one uppercase letter";
      if (!/[0-9]/.test(value)) return "Include at least one number";
      return "";
  }
}

function getPasswordStrength(password: string) {
  const checks = [
    password.length >= 8,
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ];

  return checks.filter(Boolean).length;
}

export default function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isSignup = mode === "signup";
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");
  const redirectTo = getRedirectTarget(nextParam);
  const authQuery = nextParam
    ? `?next=${encodeURIComponent(nextParam)}`
    : "";
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const [hasResolvedInitialSession, setHasResolvedInitialSession] =
    useState(false);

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
  const [shake, setShake] = useState(false);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [signupVerificationPending, setSignupVerificationPending] =
    useState(false);
  const [signupVerificationComplete, setSignupVerificationComplete] =
    useState(false);
  const [showVerificationPanel, setShowVerificationPanel] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [verificationSent, setVerificationSent] = useState(false);
  const [verificationBusy, setVerificationBusy] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState("");

  useEffect(() => {
    if (!sessionPending) {
      setHasResolvedInitialSession(true);
    }

    if (
      !sessionPending &&
      session &&
      !signupVerificationPending &&
      !submitting
    ) {
      router.replace(redirectTo);
    }
  }, [
    session,
    sessionPending,
    signupVerificationPending,
    submitting,
    redirectTo,
    router,
  ]);

  useEffect(() => {
    const errorCode = new URLSearchParams(window.location.search).get("error");
    if (errorCode === "account_not_linked") {
      setNeedsEmailVerification(true);
      setShowVerificationPanel(true);
      setServerError(
        "Google could not be matched to this Axion account. Verify the email on your existing Axion account, then try Google again.",
      );
    }
  }, []);

  function updateField(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));

    if (touched[field]) {
      setErrors((current) => ({
        ...current,
        [field]: validateField(field, value),
      }));
    }

    setServerError("");
  }

  async function handleGoogleSignIn() {
    setServerError("");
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

  async function requestVerificationCode(email: string) {
    setVerificationBusy(true);
    setVerificationMessage("");
    try {
      const { error } = await authClient.emailOtp.sendVerificationOtp({
        email,
        type: "email-verification",
      });
      if (error) {
        setVerificationMessage(
          error.message || "Could not send a verification code.",
        );
        return;
      }
      setVerificationEmail(email);
      setVerificationSent(true);
      setVerificationMessage("Check your email for a verification code.");
    } catch (error) {
      setVerificationMessage(
        error instanceof Error
          ? error.message
          : "Could not send a verification code.",
      );
    } finally {
      setVerificationBusy(false);
    }
  }

  async function sendVerificationCode() {
    const email = verificationEmail.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setVerificationMessage("Enter a valid email address.");
      return;
    }

    await requestVerificationCode(email);
  }

  async function verifyAccountEmail() {
    const email = verificationEmail.trim().toLowerCase();
    const otp = verificationCode.trim();
    if (!otp) {
      setVerificationMessage("Enter the verification code from your email.");
      return;
    }

    setVerificationBusy(true);
    setVerificationMessage("");
    try {
      const { error, data } = await authClient.emailOtp.verifyEmail({
        email,
        otp,
      });
      if (error) {
        setVerificationMessage(
          error.message || "That code could not be verified.",
        );
        return;
      }
      setNeedsEmailVerification(false);
      setServerError("");

      if (signupVerificationPending) {
        setSignupVerificationPending(false);
        setVerificationSent(false);
        if (session || data?.token) {
          router.replace(redirectTo);
          router.refresh();
        } else {
          setSignupVerificationComplete(true);
          setVerificationMessage(
            "Your email is verified. Sign in to continue.",
          );
        }
        return;
      }

      setVerificationMessage(
        "Email verified. You can now continue with Google.",
      );
    } catch (error) {
      setVerificationMessage(
        error instanceof Error
          ? error.message
          : "That code could not be verified.",
      );
    } finally {
      setVerificationBusy(false);
    }
  }

  function handleBlur(field: Field) {
    setTouched((current) => ({ ...current, [field]: true }));
    setErrors((current) => ({
      ...current,
      [field]: validateField(field, values[field]),
    }));
  }

  function triggerShake() {
    setShake(false);
    requestAnimationFrame(() => setShake(true));
    window.setTimeout(() => setShake(false), 400);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError("");

    const fields: Field[] = isSignup
      ? ["name", "email", "password"]
      : ["email", "password"];

    const nextErrors = { ...errors };

    for (const field of fields) {
      if (field === "password" && !isSignup) {
        nextErrors.password = values.password
          ? ""
          : "Please enter your password";
      } else {
        nextErrors[field] = validateField(field, values[field]);
      }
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

    setSubmitting(true);

    try {
      const result = isSignup
        ? await authClient.signUp.email({
            name: values.name.trim(),
            email: values.email.trim().toLowerCase(),
            password: values.password,
          })
        : await authClient.signIn.email({
            email: values.email.trim().toLowerCase(),
            password: values.password,
          });

      if (result.error) {
        setServerError(
          result.error.message || "Authentication failed. Please try again.",
        );
        triggerShake();
        return;
      }

      if (isSignup) {
        const email = values.email.trim().toLowerCase();
        setVerificationEmail(email);
        setVerificationCode("");
        setVerificationSent(false);
        setSignupVerificationPending(true);
        await requestVerificationCode(email);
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

  const passwordStrength = getPasswordStrength(values.password);

  if (
    (session && !signupVerificationPending && !submitting) ||
    (sessionPending && !hasResolvedInitialSession)
  ) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-300 border-t-orange-500" />
      </div>
    );
  }

  if (signupVerificationPending) {
    return (
      <section className="flex w-full max-w-[390px] flex-col justify-center px-5 py-6 sm:px-8 sm:py-4 lg:px-5 xl:px-8">
        <Link href="/" className="mb-5 inline-flex min-h-10 items-center">
          <Image
            src="/axion-light.svg"
            alt="Axion Labs"
            width={40}
            height={40}
            preload
            className="h-8 w-8"
          />
        </Link>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-orange-600">
          One last step
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
          Verify your email
        </h1>
        <p className="mt-2 text-sm leading-5 text-zinc-600">
          We sent a verification code to <strong>{verificationEmail}</strong>.
          Enter it below to finish creating your account.
        </p>
        {verificationMessage && (
          <p role="status" className="mt-3 text-xs text-zinc-700">
            {verificationMessage}
          </p>
        )}
        {verificationSent && (
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="Verification code"
            placeholder="Enter verification code"
            value={verificationCode}
            onChange={(event) => setVerificationCode(event.target.value)}
            className="mt-4 h-11 w-full rounded-lg border border-zinc-200 bg-white px-3.5 text-sm text-zinc-900 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
          />
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {verificationSent && (
            <button
              type="button"
              onClick={verifyAccountEmail}
              disabled={verificationBusy}
              className="min-h-10 rounded-full bg-zinc-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              Verify email
            </button>
          )}
          <button
            type="button"
            onClick={sendVerificationCode}
            disabled={verificationBusy}
            className="min-h-10 rounded-full border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 disabled:opacity-60"
          >
            {verificationBusy
              ? "Please wait…"
              : verificationSent
                ? "Resend code"
                : "Send verification code"}
          </button>
        </div>
      </section>
    );
  }

  if (signupVerificationComplete) {
    return (
      <section className="flex w-full max-w-[390px] flex-col justify-center px-5 py-6 sm:px-8 sm:py-4 lg:px-5 xl:px-8">
        <Link href="/" className="mb-5 inline-flex min-h-10 items-center">
          <Image
            src="/axion-light.svg"
            alt="Axion Labs"
            width={40}
            height={40}
            preload
            className="h-8 w-8"
          />
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
          Email verified
        </h1>
        <p className="mt-2 text-sm leading-5 text-zinc-600">
          Your account is ready. Sign in with your email and password to
          continue.
        </p>
        <Link
          href="/auth/signin"
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
        >
          Go to sign in
        </Link>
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
        <Link
          href="/"
          className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 transition hover:text-orange-600"
        >
          <ArrowLeft size={14} /> Back to home
        </Link>
      </div>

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
            className="font-bold text-base text-blue-600"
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
              className="absolute right-1.5 flex h-9 px-2.5 items-center justify-center rounded-md text-xs font-medium text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900"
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

      {!isSignup && !needsEmailVerification && !verificationMessage && (
        <button
          type="button"
          onClick={() => setShowVerificationPanel((open) => !open)}
          className="mt-4 w-full text-center text-xs font-semibold text-orange-600 transition hover:text-orange-700"
        >
          {showVerificationPanel
            ? "Hide email verification"
            : "Verify your email address"}
        </button>
      )}

      {(showVerificationPanel ||
        needsEmailVerification ||
        verificationMessage) && (
        <section
          className="mt-4 rounded-xl border border-orange-200 bg-orange-50/70 p-4"
          aria-label="Verify email address"
        >
          <h2 className="text-sm font-semibold text-zinc-900">
            Verify your Axion account email
          </h2>
          <p className="mt-1 text-xs leading-5 text-zinc-600">
            Neon needs the existing account email verified before Google can be
            matched to it.
          </p>
          <label
            htmlFor="verification-email"
            className="mb-1.5 mt-3 block text-xs font-medium text-zinc-700"
          >
            Email address
          </label>
          <input
            id="verification-email"
            type="email"
            autoComplete="email"
            value={verificationEmail}
            onChange={(event) => setVerificationEmail(event.target.value)}
            className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
          />
          {verificationSent && (
            <>
              <label
                htmlFor="verification-code"
                className="mb-1.5 mt-3 block text-xs font-medium text-zinc-700"
              >
                Verification code
              </label>
              <input
                id="verification-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={verificationCode}
                onChange={(event) => setVerificationCode(event.target.value)}
                className="h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
              />
            </>
          )}
          {verificationMessage && (
            <p role="status" className="mt-2 text-xs text-zinc-700">
              {verificationMessage}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={sendVerificationCode}
              disabled={verificationBusy}
              className="min-h-9 rounded-full bg-zinc-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {verificationBusy
                ? "Please wait…"
                : verificationSent
                  ? "Resend code"
                  : "Send verification code"}
            </button>
            {verificationSent && (
              <button
                type="button"
                onClick={verifyAccountEmail}
                disabled={verificationBusy}
                className="min-h-9 rounded-full border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-800 disabled:opacity-60"
              >
                Verify email
              </button>
            )}
          </div>
        </section>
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
        By continuing, you agree to Axion Labs&apos; terms and privacy policy.
      </p>

      <style>{`
        @keyframes auth-shake {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-5px); }
          40%, 80% { transform: translateX(5px); }
        }
        @keyframes auth-fade-in {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .auth-shake { animation: auth-shake 0.35s ease-in-out; }
        .auth-fade-in { animation: auth-fade-in 0.2s ease-out; }
      `}</style>
    </section>
  );
}
