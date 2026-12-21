import type { Metadata } from "next";
import { Suspense } from "react";
import AuthForm from "@/app/components/auth/AuthForm";
import AuthModelPanel from "@/app/components/auth/AuthModelPanel";

export const metadata: Metadata = {
  title: "Sign In | Axion Labs",
  description:
    "Sign in to your Axion Labs account to access your orders, saved products and engineering projects.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function SigninPage() {
  return (
    <main className="relative isolate flex min-h-svh items-center overflow-x-hidden bg-[#f8f9fb]">
      {/* Single diagonal background split */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden bg-[#101820] lg:block [clip-path:polygon(57%_0,100%_0,100%_100%,43%_100%)]"
      />

      {/* Soft orange lighting on the dark side */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden bg-[radial-gradient(ellipse_at_78%_48%,rgba(249,115,22,0.12),transparent_45%)] lg:block"
      />

      {/* Form */}
      <div className="relative z-20 flex min-h-svh w-full items-center justify-center px-4 py-5 lg:w-[49%] lg:px-8">
        <Suspense fallback={null}>
          <AuthForm mode="signin" />
        </Suspense>
      </div>

      {/* 3D object */}
      <AuthModelPanel />
    </main>
  );
}
