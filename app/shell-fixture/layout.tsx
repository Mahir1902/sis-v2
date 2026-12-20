import { notFound } from "next/navigation";
import { ShellFixtureFrame } from "./ShellFixtureFrame";

/**
 * The signed-in page frame with a fixed admin account and no backend, for the
 * browser checks in e2e/sidebar-shell.spec.ts. The e2e suite has no signed-in
 * session, so this is the only way it can reach the frame. Never served in
 * production.
 */
export default function ShellFixtureLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  return <ShellFixtureFrame>{children}</ShellFixtureFrame>;
}
