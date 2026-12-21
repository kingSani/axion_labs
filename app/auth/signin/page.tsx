import type { Metadata } from "next";
import AuthForm from "@/app/components/auth/AuthForm";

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
  return <AuthForm mode="signin" />;
}
