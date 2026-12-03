import { auth } from "@/lib/auth/server";

export default auth.middleware({
  loginUrl: "/auth/signin",
});

export const config = {
  matcher: ["/account/:path*", "/dashboard/:path*", "/gallery/submit"],
};
