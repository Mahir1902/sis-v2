import { fireEvent, render as rtlRender, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@convex-dev/auth/react", () => ({
  useAuthActions: () => ({ signOut: vi.fn() }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/students",
}));

import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Sidebar } from "./Sidebar";

// jsdom has no ResizeObserver; the drawer's focused link mounts a tooltip
// that measures itself with one.
window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// jsdom has no matchMedia; the sidebar asks it whether this is a phone.
function setViewportWidth(width: number) {
  window.innerWidth = width;
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

const render = (ui: ReactElement) =>
  rtlRender(
    <SidebarProvider>
      <SidebarTrigger />
      {ui}
    </SidebarProvider>,
  );

beforeEach(() => setViewportWidth(1280));

const links = () => screen.getAllByRole("link").map((a) => a.textContent);

describe("Sidebar — an account is offered the screens it can open", () => {
  it("shows a teacher the teacher screens only", () => {
    render(<Sidebar caller={{ role: "teacher" }} />);
    expect(links()).toEqual(["Students", "Attendance"]);
  });

  it("adds the features granted to that teacher, and nothing else", () => {
    render(
      <Sidebar
        caller={{
          role: "teacher",
          grants: ["viewAuditLog", "promoteStudents"],
        }}
      />,
    );
    expect(links()).toEqual([
      "Students",
      "Attendance",
      "Promotions",
      "Audit Log",
    ]);
  });

  it("shows an admin every screen", () => {
    render(<Sidebar caller={{ role: "admin" }} />);
    expect(links()).toHaveLength(15);
    expect(links()).toContain("Settings");
  });

  it("gives a student account its own record and no roster", () => {
    render(<Sidebar caller={{ role: "student", studentId: "s1" }} />);
    expect(links()).toEqual(["My Record"]);
    expect(screen.getByRole("link", { name: "My Record" })).toHaveAttribute(
      "href",
      "/students/s1",
    );
  });

  it("offers nothing before the account is known", () => {
    render(<Sidebar />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });
});

// Source: the task's ask that on a phone the drawer opens and a nav click
// closes it, so the page just opened is not left covered.
describe("Sidebar — on a phone it is a drawer", () => {
  it("stays out of the page until opened, and closes when a screen is picked", () => {
    setViewportWidth(375);
    render(<Sidebar caller={{ role: "teacher" }} />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Attendance" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
