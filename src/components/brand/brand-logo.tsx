"use client";

import * as React from "react";
import Image from "next/image";
import { useAuth } from "@/components/auth/auth-provider";
import { isFirebaseClientConfigured } from "@/lib/firebase/config";
import { fetchOrganization, ORG_UPDATED_EVENT } from "@/modules/org/org-service";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  variant?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  collapsed?: boolean;
  className?: string;
}

interface CustomBrandInfo {
  orgId: string;
  logoUrl?: string | null;
  title?: string | null;
  tagline?: string | null;
}

/**
 * Identidade visual dinâmica: usa logomarca e nome comercial personalizados da organização quando configurados.
 */
export function BrandLogo({
  variant = "dark",
  size = "md",
  collapsed = false,
  className,
}: BrandLogoProps) {
  const { claims } = useAuth();
  const orgId = claims.orgId;
  const [brand, setBrand] = React.useState<CustomBrandInfo | null>(null);

  React.useEffect(() => {
    if (!orgId || !isFirebaseClientConfigured()) return;
    let active = true;

    const loadBrand = () => {
      fetchOrganization(orgId)
        .then((org) => {
          if (!active || !org) return;
          setBrand({
            orgId,
            logoUrl: org.logoUrl ?? null,
            title: org.tradeName || org.name || null,
            tagline: org.tagline ?? null,
          });
        })
        .catch(() => {
          // Mantém marca padrão se ainda não autenticado no cliente
        });
    };

    loadBrand();
    window.addEventListener(ORG_UPDATED_EVENT, loadBrand);
    return () => {
      active = false;
      window.removeEventListener(ORG_UPDATED_EVENT, loadBrand);
    };
  }, [orgId]);

  const activeBrand = brand && brand.orgId === orgId ? brand : null;
  const title = (activeBrand?.title || "JHON DOG TRAINER").toUpperCase();
  const tagline = activeBrand?.tagline || "Adestramento & Comportamento";

  const isLightText = variant === "light";

  const markSizes = {
    sm: "h-9 w-9 rounded-lg",
    md: "h-10 w-10 rounded-xl",
    lg: "h-12 w-12 rounded-xl",
  };

  const officialLogoSizes = {
    sm: "h-9 w-auto",
    md: "h-10 w-auto",
    lg: "h-12 w-auto",
  };

  const titleSizes = {
    sm: "text-xs sm:text-sm",
    md: "text-sm sm:text-[15px]",
    lg: "text-base sm:text-lg",
  };

  return (
    <div className={cn("inline-flex items-center gap-2.5 sm:gap-3 select-none min-w-0", className)}>
      {activeBrand?.logoUrl ? (
        <div
          className={cn(
            "relative flex shrink-0 items-center justify-center overflow-hidden bg-card p-1 ring-1",
            markSizes[size],
            isLightText ? "ring-[#C6A64B]/35" : "ring-border"
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeBrand.logoUrl}
            alt={title}
            className="h-full w-full object-contain"
          />
        </div>
      ) : (
        <div className="relative flex shrink-0 items-center justify-center">
          <Image
            src="/images/logo.png"
            alt={title}
            width={794}
            height={852}
            className={cn(
              "object-contain shrink-0",
              officialLogoSizes[size],
              isLightText
                ? "invert brightness-95 contrast-110"
                : "brightness-95 contrast-110"
            )}
          />
        </div>
      )}

      {!collapsed && (
        <div className="flex flex-col leading-none min-w-0">
          <span
            className={cn(
              "font-heading font-semibold tracking-[0.06em] uppercase whitespace-nowrap truncate",
              titleSizes[size],
              isLightText ? "text-[#F7F5F0]" : "text-foreground"
            )}
          >
            {title}
          </span>
          <span
            className={cn(
              "mt-1 text-[9px] sm:text-[10px] font-medium tracking-[0.07em] sm:tracking-[0.11em] uppercase whitespace-nowrap truncate",
              isLightText ? "text-[#C9BFA9]/80" : "text-muted-foreground"
            )}
          >
            {tagline}
          </span>
        </div>
      )}
    </div>
  );
}
