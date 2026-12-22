import { ArrowLeft, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface BackLink {
  href: string;
  /** Where the link goes, as the reader names it: "All Students". */
  label: string;
}

/** The quiet "back to the list" link that sits above a page's title. */
export function PageBackLink({
  href,
  label,
  className,
}: BackLink & { className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground",
        className,
      )}
    >
      <ArrowLeft className="size-4" aria-hidden />
      {label}
    </Link>
  );
}

interface PageHeaderProps {
  title: React.ReactNode;
  /** The page's mark in brand green, drawn before the title. */
  icon?: LucideIcon;
  /** One muted line under the title: a count, a date, a short explanation. */
  description?: React.ReactNode;
  /** Buttons at the right of the title; they wrap under it when space runs out. */
  actions?: React.ReactNode;
  back?: BackLink;
  className?: string;
}

/**
 * The title block of a dashboard page, in three layouts: title and actions;
 * title, description and actions; and any of those under a back link.
 */
export function PageHeader({
  title,
  icon: Icon,
  description,
  actions,
  back,
  className,
}: PageHeaderProps) {
  return (
    <div className={cn("flex shrink-0 flex-col gap-2", className)}>
      {back && <PageBackLink {...back} />}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            {Icon && (
              <Icon className="size-6 shrink-0 text-school-green" aria-hidden />
            )}
            <h1 className="truncate text-2xl font-bold text-foreground">
              {title}
            </h1>
          </div>
          {description && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
