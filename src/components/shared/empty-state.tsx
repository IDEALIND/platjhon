import Link from "next/link";
import { PawPrint, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  compact?: boolean;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  compact = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center rounded-xl border border-dashed border-border bg-muted/35",
        compact ? "px-4 py-8" : "px-6 py-12",
        className
      )}
    >
      <div className="relative flex size-12 items-center justify-center rounded-2xl bg-card border border-border shadow-xs text-primary mb-3.5">
        <Icon className="size-5" strokeWidth={1.75} />
        <PawPrint className="size-3 text-beige absolute -top-1 -right-1 rotate-12" />
      </div>
      <h3 className="font-heading text-sm sm:text-base font-semibold text-foreground">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-xs sm:text-sm text-muted-foreground leading-relaxed">
        {description}
      </p>
      {actionLabel && actionHref && (
        <Button
          variant="outline"
          size="sm"
          className="mt-4 h-10 px-4 border-primary/20 text-primary hover:bg-sage-soft"
          render={<Link href={actionHref} />}
        >
          {actionLabel}
        </Button>
      )}
      {actionLabel && !actionHref && onAction && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onAction}
          className="mt-4 h-10 px-4 border-primary/20 text-primary hover:bg-sage-soft"
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
