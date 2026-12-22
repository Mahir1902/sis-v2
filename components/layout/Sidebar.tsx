"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import {
  ArrowUpCircle,
  BarChart3,
  BookOpen,
  CalendarOff,
  ClipboardCheck,
  ClipboardList,
  DollarSign,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  type LucideIcon,
  Receipt,
  Settings,
  Upload,
  UserRound,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  Sidebar as SidebarRoot,
  useSidebar,
} from "@/components/ui/sidebar";
import { type Capability, can, type PolicyCaller } from "@/lib/accessPolicy";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** What a role must be able to do to be offered this screen. */
  capability: Capability;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    label: "Overview",
    items: [
      {
        href: "/dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
        capability: "viewDashboard",
      },
    ],
  },
  {
    label: "Student Management",
    items: [
      {
        href: "/students",
        label: "Students",
        icon: Users,
        capability: "listStudents",
      },
      {
        href: "/attendance",
        label: "Attendance",
        icon: ClipboardCheck,
        capability: "viewAttendance",
      },
      {
        href: "/student-fees",
        label: "Student Fees",
        icon: DollarSign,
        capability: "manageStudentFees",
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        href: "/fees",
        label: "Fee Structures",
        icon: BookOpen,
        capability: "manageFeeStructures",
      },
      {
        href: "/receipts",
        label: "Receipts",
        icon: Receipt,
        capability: "manageReceipts",
      },
      {
        href: "/admin/transactions",
        label: "Transaction Log",
        icon: Receipt,
        capability: "viewTransactionLog",
      },
      {
        href: "/admin/assessments",
        label: "Assessments",
        icon: GraduationCap,
        capability: "browseAssessments",
      },
      {
        href: "/admin/class-analytics",
        label: "Class Analytics",
        icon: BarChart3,
        capability: "viewClassAnalytics",
      },
      {
        href: "/admin/promotions",
        label: "Promotions",
        icon: ArrowUpCircle,
        capability: "promoteStudents",
      },
      {
        href: "/admin/subjects",
        label: "Subjects",
        icon: BookOpen,
        capability: "manageSubjects",
      },
      {
        href: "/admin/import-students",
        label: "Import Students",
        icon: Upload,
        capability: "importStudents",
      },
      {
        href: "/admin/audit-log",
        label: "Audit Log",
        icon: ClipboardList,
        capability: "viewAuditLog",
      },
      {
        href: "/admin/calendar",
        label: "School Calendar",
        icon: CalendarOff,
        capability: "manageCalendar",
      },
      {
        href: "/admin/settings",
        label: "Settings",
        icon: Settings,
        capability: "manageUsers",
      },
    ],
  },
];

// The block's rows are 32px; this app's were 40px, which phones need to tap.
const ROW_SIZE =
  "h-10 group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:p-3!";

interface SidebarProps {
  /** The signed-in account: its role, granted features and linked student. */
  caller?: PolicyCaller;
  email?: string;
}

export function Sidebar({ caller, email }: SidebarProps) {
  const { isMobile, setOpenMobile } = useSidebar();
  const pathname = usePathname();
  const { signOut } = useAuthActions();
  const router = useRouter();

  async function handleSignOut() {
    await signOut();
    router.replace("/login");
  }

  // An account is offered exactly the screens the Access Policy lets it open
  // — its role's, plus any feature granted to this teacher.
  const visibleGroups = navGroups
    .map((g) => ({
      ...g,
      items: g.items.filter((item) => can(caller, item.capability)),
    }))
    .filter((g) => g.items.length > 0);
  // A student account has one screen: its own record.
  if (caller?.role === "student" && caller.studentId) {
    visibleGroups.unshift({
      label: "My School",
      items: [
        {
          href: `/students/${caller.studentId}`,
          label: "My Record",
          icon: UserRound,
          capability: "viewReferenceData",
        },
      ],
    });
  }

  // The phone drawer is a modal over the page: without this it would stay
  // open across a client-side navigation and hide the screen just opened.
  function closeDrawer() {
    if (isMobile) setOpenMobile(false);
  }

  return (
    <SidebarRoot collapsible="icon">
      <SidebarHeader className="h-14 justify-center border-b px-4 group-data-[collapsible=icon]:px-2">
        <span className="truncate text-lg font-bold text-school-green group-data-[collapsible=icon]:hidden">
          SIS v2
        </span>
      </SidebarHeader>

      <SidebarContent>
        {visibleGroups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel className="h-6 uppercase tracking-wider">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5 group-data-[collapsible=icon]:items-center">
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={
                        pathname === item.href ||
                        pathname.startsWith(`${item.href}/`)
                      }
                      tooltip={item.label}
                      className={`${ROW_SIZE} rounded-l-none border-l-2 border-transparent group-data-[collapsible=icon]:rounded-md group-data-[collapsible=icon]:border-l-0 data-[active=true]:border-school-green data-[active=true]:bg-primary/10 data-[active=true]:text-school-green`}
                    >
                      <Link href={item.href} onClick={closeDrawer}>
                        <item.icon />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t">
        <span
          className="truncate px-2 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden"
          title={email}
        >
          {email ?? ""}
        </span>
        <SidebarMenu className="gap-0.5 group-data-[collapsible=icon]:items-center">
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={handleSignOut}
              tooltip="Sign out"
              className={`${ROW_SIZE} hover:text-destructive`}
            >
              <LogOut />
              <span>Sign out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </SidebarRoot>
  );
}
