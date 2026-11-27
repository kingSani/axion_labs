 "use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, CircleAlert, LoaderCircle } from "lucide-react";

function PaymentReturn() {
  const params = useSearchParams();
  const reference = params.get("reference") || params.get("trxref");
  const [state, setState] = useState<"checking" | "success" | "failed">("checking");
  const [message, setMessage] = useState("Confirming your payment with Paystack…");

  useEffect(() => {
    let active = true;
    async function verify() {
      if (!reference) {
        setState("failed");
        setMessage("No payment reference was supplied.");
        return;
      }
      try {
        const response = await fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reference }),
        });
        const result = await response.json();
        if (!active) return;
        if (!response.ok || !result.success) throw new Error(result.error || "Payment could not be confirmed.");
        setState("success");
        setMessage("Your payment is confirmed. Your order has been recorded.");
      } catch (error) {
        if (!active) return;
        setState("failed");
        setMessage(error instanceof Error ? error.message : "Payment verification failed.");
      }
    }
    void verify();
    return () => { active = false; };
  }, [reference]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-5 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-xl dark:bg-slate-900">
        {state === "checking" ? (
          <LoaderCircle className="mx-auto animate-spin text-orange-500" size={38} />
        ) : state === "success" ? (
          <CheckCircle2 className="mx-auto text-emerald-500" size={42} />
        ) : (
          <CircleAlert className="mx-auto text-orange-500" size={42} />
        )}
        <h1 className="mt-5 text-2xl font-semibold">{state === "success" ? "Order confirmed" : state === "failed" ? "Payment not confirmed" : "Verifying payment"}</h1>
        <p className="mt-3 text-sm leading-7 text-slate-500">{message}</p>
        <Link href="/store" className="mt-7 inline-flex h-11 items-center justify-center rounded-full bg-orange-500 px-6 text-sm font-semibold text-white hover:bg-orange-600">Back to store</Link>
      </div>
    </main>
  );
}

export default function CheckoutReturnPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-100 dark:bg-slate-950">
          <p className="text-sm text-slate-500">Loading payment status…</p>
        </main>
      }
    >
      <PaymentReturn />
    </Suspense>
  );
}
