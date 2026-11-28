import { lazy, Suspense } from "react";
import { MotionConfig } from "framer-motion";
import { ThemeProvider } from "./context/ThemeContext.js";
import { RouterProvider, useRouter } from "./lib/router.js";

const LandingPage = lazy(async () => {
  const mod = await import("./pages/LandingPage.js");
  return { default: mod.LandingPage };
});

const WorkspacePage = lazy(async () => {
  const mod = await import("./pages/WorkspacePage.js");
  return { default: mod.WorkspacePage };
});

function AppRoutes() {
  const { pathname } = useRouter();
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh flex items-center justify-center bg-[var(--quibble-canvas)] text-sm text-[var(--quibble-muted)]">
          Convening quibble interface...
        </div>
      }
    >
      {pathname === "/app" || pathname.startsWith("/app/") ? (
        <WorkspacePage />
      ) : (
        <LandingPage />
      )}
    </Suspense>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <RouterProvider>
          <AppRoutes />
        </RouterProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}
