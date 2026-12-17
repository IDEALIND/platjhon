"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, LayoutGrid, LogOut, Search, UserCircle2 } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { InstallAppButton } from "@/components/pwa/install-app-button";
import { GlobalSearchDialog } from "@/components/shared/global-search-dialog";
import { useAuth } from "@/components/auth/auth-provider";
import { NotificationsCenterPanel } from "@/modules/notifications/components/notifications-panel";
import { subscribeUserUnreadNotificationCount } from "@/modules/notifications/notifications-service";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { SessionUser } from "@/lib/auth/types";
import { getNavItemByPath, TUTOR_NAV_ITEMS } from "@/lib/navigation";
import { cn } from "cn";

export function TutorShell({
  session,
  children,
}: {
  session: SessionUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { logout } = useAuth();
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [notificationsOpen, setNotificationsOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(0);

  React.useEffect(() => {
    return subscribeUserUnreadNotificationCount({
      orgId: session.orgId ?? null,
      userId: session.uid,
      onCount: setUnreadCount,
    });
  }, [session.orgId, session.uid]);

  const primaryMobileItems = TUTOR_NAV_ITEMS.filter((item) => item.mobilePrimary);
  const activeNav = getNavItemByPath(TUTOR_NAV_ITEMS, pathname);
  const isSecondaryRouteActive =
    activeNav !== undefined && !primaryMobileItems.some((item) => item.id === activeNav.id);

  const displayName = session.displayName || session.email || "Tutor";

  return (
    <div className="min-h-screen flex flex-col bg-background bg-paw-pattern text-foreground">
      {/* Cabeçalho Compacto Mobile & Desktop */}
      <header className="sticky top-0 z-30 border-b border-border/85 bg-card/92 backdrop-blur-md pt-safe">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <Link
            href="/tutor"
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
          >
            <BrandLogo size="sm" />
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setSearchOpen(true)}
              aria-label="Buscar na área do tutor"
              className="size-10 text-muted-foreground hover:text-foreground"
            >
              <Search className="size-4.5" />
            </Button>

            <Sheet open={notificationsOpen} onOpenChange={setNotificationsOpen}>
              <SheetTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Notificações do tutor"
                    className="size-10 text-muted-foreground hover:text-foreground relative"
                  />
                }
              >
                <Bell className="size-4.5" />
                {unreadCount > 0 && (
                  <span
                    aria-label={`${unreadCount} notificações não lidas`}
                    className="absolute top-1.5 right-1.5 inline-flex min-w-4 h-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground"
                  >
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </SheetTrigger>
              <SheetContent side="right" className="w-full sm:max-w-md bg-card overflow-y-auto">
                <SheetHeader className="border-b border-border pb-4">
                  <SheetTitle>Suas Notificações</SheetTitle>
                  <SheetDescription>
                    Atualizações de agendamentos, novas tarefas e retorno dos vídeos enviados.
                  </SheetDescription>
                </SheetHeader>
                <div className="p-4">
                  <NotificationsCenterPanel
                    orgId={session.orgId ?? null}
                    userId={session.uid}
                    onNavigate={() => setNotificationsOpen(false)}
                  />
                </div>
              </SheetContent>
            </Sheet>

            <InstallAppButton variant="header" />

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 px-2.5 gap-1.5 rounded-full border-border bg-background"
                    aria-label="Opções da conta"
                  />
                }
              >
                <UserCircle2 className="size-4 text-primary" />
                <span className="hidden sm:inline text-xs font-medium max-w-[120px] truncate">
                  {displayName}
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>
                    <p className="text-xs font-semibold truncate">{displayName}</p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      Tutor · {session.email}
                    </p>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<Link href="/tutor/perfil" />}>
                  Meu Perfil e Alterar Senha
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void logout()} variant="destructive">
                  <LogOut className="size-3.5" />
                  <span>Encerrar sessão</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Navegação Desktop & Tablet (>= md) */}
        <nav
          aria-label="Menu principal do tutor"
          className="hidden md:block border-t border-border/60 bg-background/70"
        >
          <div className="max-w-6xl mx-auto px-6 py-2 flex flex-wrap items-center gap-1">
            {TUTOR_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/tutor"
                  ? pathname === "/tutor"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className="size-3.5 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Conteúdo Principal */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 py-4 pb-24 sm:px-6 sm:py-6 md:pb-8">
        {children}
      </main>

      {/* Navegação Inferior Mobile (< md) */}
      <nav
        aria-label="Navegação inferior do tutor"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-card/95 backdrop-blur-md pb-safe shadow-[0_-4px_24px_-12px_rgba(27,59,43,0.12)]"
      >
        <div className="grid grid-cols-5 items-center h-16 px-1">
          {primaryMobileItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/tutor"
                ? pathname === "/tutor"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.id}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 min-h-12 rounded-xl px-1 transition-colors",
                  isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                    isActive ? "bg-sage-soft text-primary" : "bg-transparent"
                  )}
                >
                  <Icon className="size-4.5" strokeWidth={isActive ? 2.1 : 1.75} />
                </span>
                <span className={cn("text-[10px] leading-none truncate max-w-full", isActive && "font-semibold")}>
                  {item.shortLabel ?? item.label}
                </span>
              </Link>
            );
          })}

          <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
            <SheetTrigger
              render={
                <button
                  type="button"
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 min-h-12 rounded-xl px-1 transition-colors",
                    isSecondaryRouteActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
                  )}
                />
              }
            >
              <span
                className={cn(
                  "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                  isSecondaryRouteActive ? "bg-sage-soft text-primary" : "bg-transparent"
                )}
              >
                <LayoutGrid className="size-4.5" strokeWidth={isSecondaryRouteActive ? 2.1 : 1.75} />
              </span>
              <span className={cn("text-[10px] leading-none", isSecondaryRouteActive && "font-semibold")}>
                Menu
              </span>
            </SheetTrigger>

            <SheetContent side="bottom" className="rounded-t-2xl max-h-[82vh] bg-card px-4 pb-safe">
              <SheetHeader className="px-0 pt-2 pb-3 border-b border-border text-left">
                <SheetTitle className="text-base">Área do Tutor — Todos os Módulos</SheetTitle>
                <SheetDescription className="text-xs">
                  Acesso completo a todas as funcionalidades da sua conta e dos seus cães.
                </SheetDescription>
              </SheetHeader>

              <div className="grid grid-cols-2 gap-2.5 py-4 overflow-y-auto">
                {TUTOR_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.href === "/tutor"
                      ? pathname === "/tutor"
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);

                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl border p-3 min-h-12 transition-colors",
                        isActive
                          ? "border-primary/30 bg-sage-soft text-primary font-semibold"
                          : "border-border bg-background/70 text-foreground hover:bg-muted"
                      )}
                    >
                      <Icon className="size-4 shrink-0 text-primary" />
                      <span className="text-xs font-medium truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>

      <GlobalSearchDialog
        items={TUTOR_NAV_ITEMS}
        environmentLabel="Área do Tutor"
        open={searchOpen}
        onOpenChange={setSearchOpen}
      />
    </div>
  );
}
