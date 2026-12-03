"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";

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

  const { data: session, isPending: sessionPending } = authClient.useSession();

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

  useEffect(() => {
    if (!sessionPending && session) {
      router.replace("/");
    }
  }, [session, sessionPending, router]);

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
        callbackURL: window.location.origin,
      });
      if (result.error) {
        setServerError(result.error.message || "Google sign-in could not start.");
        setSubmitting(false);
      }
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Google sign-in could not start.");
      setSubmitting(false);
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

      router.replace("/");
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

  if (sessionPending || session) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-300 border-t-orange-500" />
      </div>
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
            src="/axion-logo.svg"
            alt="Axion Labs"
            width={142}
            height={40}
            priority
            className="h-8 w-auto"
          />
        </Link>
        <Link href="/" className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 transition hover:text-orange-600"><ArrowLeft size={14} /> Back to home</Link>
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
          <span aria-hidden="true" className="font-bold text-base text-blue-600">G</span>
          Continue with Google
        </button>
        <div className="mb-4 flex items-center gap-3 text-[10px] uppercase tracking-widest text-zinc-400"><span className="h-px flex-1 bg-zinc-200" />or with email<span className="h-px flex-1 bg-zinc-200" /></div>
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

      <p className="mt-5 text-center text-xs text-zinc-500">
        {isSignup ? "Already have an account?" : "New to Axion Labs?"}{" "}
        <Link
          href={isSignup ? "/auth/signin" : "/auth/signup"}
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
