import {
  convexAuthNextjsMiddleware,
  createRouteMatcher,
  nextjsMiddlewareRedirect,
} from "@convex-dev/auth/nextjs/server";

const isPublicPage = createRouteMatcher(["/login", "/invite/(.*)"]);
// app/shell-fixture answers 404 in production; elsewhere the browser checks
// open it with no session.
const isShellFixture = createRouteMatcher(["/shell-fixture(.*)"]);

export const proxy = convexAuthNextjsMiddleware(
  async (request, { convexAuth }) => {
    if (process.env.NODE_ENV !== "production" && isShellFixture(request)) {
      return;
    }
    const isAuthenticated = await convexAuth.isAuthenticated();
    if (!isPublicPage(request) && !isAuthenticated) {
      return nextjsMiddlewareRedirect(request, "/login");
    }
    if (isPublicPage(request) && isAuthenticated) {
      return nextjsMiddlewareRedirect(request, "/dashboard");
    }
  },
  {
    cookieConfig: {
      maxAge: 60 * 60 * 24 * 30, // 30 days
    },
  },
);

export const config = {
  matcher: ["/((?!.*\\..*|_next).*)", "/", "/(api|trpc)(.*)"],
};
