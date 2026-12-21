import { NextRequest } from "next/server";
import { getAuth } from "@/lib/auth/server";

let middleware: ReturnType<ReturnType<typeof getAuth>["middleware"]> | undefined;

export default function proxy(request: NextRequest) {
  middleware ??= getAuth().middleware({ loginUrl: "/auth/signin" });
  return middleware(request);
}

export const config = {
  matcher: ["/account/:path*", "/dashboard/:path*", "/gallery/submit"],
};
