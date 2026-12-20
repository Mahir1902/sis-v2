---
name: Touch target sizes in Sidebar
description: Sidebar toggle and sign-out buttons are below the 44px minimum touch target — flag in future sidebar changes
type: feedback
---

The sidebar is the shadcn Sidebar block (`components/ui/sidebar.tsx`). Its defaults are small: `SidebarMenuButton` rows are 32px (`h-8`) and `SidebarTrigger` is 28px (`size-7`). `components/layout/Sidebar.tsx` raises nav rows and sign-out to 40px (`h-10`, `size-10` when collapsed) and `components/layout/DashboardShell.tsx` raises the trigger to 36px (`size-9`). All are still below the WCAG 44x44px minimum touch target.

**Why:** Previously flagged in Frontend Review (Sign-out button, 2026-04-13) as a non-blocking suggestion. The sidebar replacement kept the earlier 40px rows rather than the block's 32px.

**How to apply:** Any future PR touching `components/layout/Sidebar.tsx`, `DashboardShell.tsx` or `components/ui/sidebar.tsx` must not shrink these below their current sizes. Flag as 🟡 SUGGESTED in review while they stay under 44px.
