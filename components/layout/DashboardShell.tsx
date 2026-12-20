"use client";

import { useState } from "react";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import type { PolicyCaller } from "@/lib/accessPolicy";
import { Sidebar } from "./Sidebar";

interface DashboardShellProps {
  caller?: PolicyCaller;
  email?: string;
  children: React.ReactNode;
}

// SidebarProvider writes this cookie on every toggle but never reads it.
function readSavedOpen(): boolean {
  if (typeof document === "undefined") return true;
  return !document.cookie
    .split("; ")
    .some((entry) => entry === "sidebar_state=false");
}

/**
 * The signed-in page frame: sidebar, slim header and the page scroller.
 * Mount it on the client only — it reads the saved open state from a cookie
 * on first render, which a server render cannot see.
 */
export function DashboardShell({
  caller,
  email,
  children,
}: DashboardShellProps) {
  const [defaultOpen] = useState(readSavedOpen);

  return (
    <SidebarProvider
      defaultOpen={defaultOpen}
      className="h-svh overflow-hidden bg-gray-50 print:h-auto print:overflow-visible"
      style={
        {
          "--sidebar-width": "300px",
          "--sidebar-width-icon": "4rem",
        } as React.CSSProperties
      }
    >
      <Sidebar caller={caller} email={email} />
      <SidebarInset className="min-h-0 min-w-0 overflow-hidden bg-gray-50 print:overflow-visible">
        <header className="flex h-14 shrink-0 items-center border-b bg-white px-4 print:hidden">
          <SidebarTrigger className="size-9" />
        </header>
        {/* The page's only scroller: the attendance save bar and the mark
            entry grid's sticky column and bar stick to this box, and their
            -bottom-6 offsets cancel its p-6. */}
        <div className="min-h-0 flex-1 overflow-auto p-6 print:overflow-visible">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
