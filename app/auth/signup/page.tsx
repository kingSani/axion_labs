import type { Metadata } from "next";
import AuthForm from "@/app/components/auth/AuthForm";

export const metadata: Metadata = {
  title: "Create Account | Axion Labs",
  description:
    "Create your Axion Labs account to manage orders, explore engineering products and access your projects.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function SignupPage() {
  return <AuthForm mode="signup" />;
}
