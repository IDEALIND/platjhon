import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "cn";

interface KpiCardProps {
  label: string;
  value: string | number;
  helper: string;
  icon: LucideIcon;
  href?: string;
  tone?: "default" | "sage" | "beige" | "forest";
  className?: string;
}

export function KpiCard({
  label,
  value,
  helper,
  icon: Icon,
  href,
  tone = "default",
  className,
}: KpiCardProps) {
  const iconToneClasses = {
    default: "bg-muted text-foreground/80",
    sage: "bg-sage-soft text-primary",
    beige: "bg-secondary text-secondary-foreground",
    forest: "bg-primary text-primary-foreground",
  };

  const content = (
    <div
      className={cn(
        "group relative overflow-hidden card-surface rounded-xl p-4 sm:p-5 transition-all duration-200",
        href && "hover:border-primary/35 hover:-translate-y-0.5 hover:shadow-[0_6px_24px_-10px_rgba(27,59,43,0.18)]",
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-x-0 top-0 h-1 transition-opacity",
          tone === "forest"
            ? "bg-primary"
            : tone === "sage"
              ? "bg-sage"
              : tone === "beige"
                ? "bg-beige"
                : "bg-border"
        )}
      />
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.06em] text-muted-foreground truncate">
            {label}
          </p>
          <p className="font-heading text-2xl sm:text-[26px] font-semibold tracking-tight text-foreground tabular-nums">
            {value}
          </p>
        </div>

        <div
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105",
            iconToneClasses[tone]
          )}
        >
          <Icon className="size-4.5" strokeWidth={1.85} />
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 pt-2.5 border-t border-border/60">
        <span className="text-xs text-muted-foreground truncate">{helper}</span>
        {href && (
          <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground group-hover:text-primary transition-colors" />
        )}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl">
        {content}
      </Link>
    );
  }

  return content;
}
