"use client";

import { ConvexAuthNextjsProvider } from "@convex-dev/auth/nextjs";
import { ConvexReactClient } from "convex/react";
import { useEffect, useState } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";

// The sidebar's sign-out button needs the auth provider; nothing here signs
// in, so this address is never contacted with credentials.
const convex = new ConvexReactClient("https://shell-fixture.invalid");

export function ShellFixtureFrame({ children }: { children: React.ReactNode }) {
  // DashboardShell is client-only (it reads a cookie on first render).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return (
    <ConvexAuthNextjsProvider client={convex}>
      <DashboardShell caller={{ role: "admin" }} email="admin@example.test">
        {children}
      </DashboardShell>
    </ConvexAuthNextjsProvider>
  );
}
