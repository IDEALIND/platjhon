import { cn } from "@/lib/utils";

/**
 * Emblema vetorial exclusivo de cão + pegada para identidade JHON DOG TRAINER.
 */
export function CanineCrestSvg({
  className,
  variant = "light",
}: {
  className?: string;
  variant?: "light" | "dark";
}) {
  const stroke = variant === "light" ? "#F7F5F0" : "#1B3B2B";
  const accent = variant === "light" ? "#C9BFA9" : "#5B7A68";

  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("size-6", className)}
      aria-hidden="true"
    >
      {/* Silhueta estilizada de perfil canino atento + coleira dourada */}
      <path
        d="M11 26.5C11 21.8 12.6 18.2 14.5 16L13.5 9.2C13.3 8.1 14.5 7.4 15.4 8.1L19.1 11.2C20.5 10.9 22.1 11 23.4 11.6L26.2 8.7C27 7.9 28.4 8.5 28.2 9.7L27.5 13.7C29 15 29.7 16.9 29.2 18.7C28.8 20.1 27.3 20.9 25.4 21.1L23.5 21.3C22.8 22.8 22.6 24.7 23 26.5"
        stroke={stroke}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22.8" cy="14.7" r="1.35" fill={accent} />
      <path
        d="M12.2 23.8C15.1 25.1 19.3 25.2 22.4 23.7"
        stroke={accent}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="8.2" cy="14.2" r="1.4" fill={accent} opacity="0.9" />
      <circle cx="6.2" cy="17.8" r="1.15" fill={accent} opacity="0.75" />
      <circle cx="10.1" cy="17.8" r="1.15" fill={accent} opacity="0.75" />
    </svg>
  );
}

/**
 * Trilha decorativa sutil de pegadas para fundos de banners e cards hero.
 */
export function PawTrailDecor({
  className,
  tone = "light",
}: {
  className?: string;
  tone?: "light" | "dark";
}) {
  const fill = tone === "light" ? "#C9BFA9" : "#1B3B2B";
  const paws = [
    { x: 18, y: 84, r: -18, s: 0.9, o: 0.14 },
    { x: 64, y: 58, r: -10, s: 0.8, o: 0.11 },
    { x: 112, y: 74, r: -24, s: 1.0, o: 0.14 },
    { x: 164, y: 42, r: -12, s: 0.85, o: 0.12 },
    { x: 214, y: 62, r: -20, s: 0.95, o: 0.16 },
  ];

  return (
    <svg
      viewBox="0 0 250 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("pointer-events-none select-none", className)}
      aria-hidden="true"
    >
      {paws.map((p, idx) => (
        <g
          key={idx}
          transform={`translate(${p.x}, ${p.y}) rotate(${p.r}) scale(${p.s})`}
          opacity={p.o}
          fill={fill}
        >
          <ellipse cx="0" cy="4" rx="6.5" ry="5.5" />
          <ellipse cx="-6.8" cy="-4.5" rx="2.3" ry="3.1" transform="rotate(-18 -6.8 -4.5)" />
          <ellipse cx="-2.3" cy="-7.6" rx="2.2" ry="3.2" transform="rotate(-6 -2.3 -7.6)" />
          <ellipse cx="2.7" cy="-7.6" rx="2.2" ry="3.2" transform="rotate(6 2.7 -7.6)" />
          <ellipse cx="7.0" cy="-4.3" rx="2.3" ry="3.1" transform="rotate(18 7.0 -4.3)" />
        </g>
      ))}
    </svg>
  );
}

/**
 * Separador visual elegante com pegada canina centralizada.
 */
export function PawDivider({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)} aria-hidden="true">
      <div className="h-px flex-1 bg-border/80" />
      <svg
        viewBox="0 0 24 24"
        className="size-4 text-sage/75 shrink-0"
        fill="currentColor"
      >
        <ellipse cx="12" cy="15.2" rx="4.4" ry="3.8" />
        <circle cx="6.7" cy="9.7" r="1.7" />
        <circle cx="10.1" cy="7.2" r="1.7" />
        <circle cx="13.9" cy="7.2" r="1.7" />
        <circle cx="17.3" cy="9.7" r="1.7" />
      </svg>
      <div className="h-px flex-1 bg-border/80" />
    </div>
  );
}
