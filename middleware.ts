import { authMiddleware } from "@clerk/nextjs";

export default authMiddleware({
  publicRoutes: ["/(.*)"],
  // Application API routes enforce their own JWT/admin authorization. Clerk
  // must not turn public catalog requests into 401 responses.
  ignoredRoutes: ["/api/(.*)"],
});

export const config = {
  matcher: ["/((?!.+\\.[\\w]+$|_next).*)", "/", "/(api|trpc)(.*)", "/__clerk/:path*"],
};
