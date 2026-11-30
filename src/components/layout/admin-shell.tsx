"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Clock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldCheck,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { GlobalSearchDialog } from "@/components/shared/global-search-dialog";
import { useAuth } from "@/components/auth/auth-provider";
import { NotificationsCenterPanel } from "@/modules/notifications/components/notifications-panel";
import { subscribeUserUnreadNotificationCount } from "@/modules/notifications/notifications-service";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { SessionUser } from "@/lib/auth/types";
import {
  ADMIN_NAV_GROUPS,
  ADMIN_NAV_ITEMS,
  getNavItemByPath,
} from "@/lib/navigation";
import { cn } from "cn";

const SIDEBAR_STORAGE_KEY = "jdt:admin-sidebar-collapsed";
const SIDEBAR_EVENT = "jdt:sidebar-change";

function subscribeSidebar(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(SIDEBAR_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SIDEBAR_EVENT, callback);
  };
}

function getSidebarSnapshot() {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name || email || "JD").trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function AdminShell({
  session,
  children,
}: {
  session: SessionUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { logout } = useAuth();
  const collapsed = React.useSyncExternalStore(
    subscribeSidebar,
    getSidebarSnapshot,
    () => false
  );
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [notificationsOpen, setNotificationsOpen] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(0);

  React.useEffect(() => {
    return subscribeUserUnreadNotificationCount({
      orgId: session.orgId ?? null,
      userId: session.uid,
      onCount: setUnreadCount,
    });
  }, [session.orgId, session.uid]);

  function toggleCollapsed() {
    try {
      const next = !getSidebarSnapshot();
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      window.dispatchEvent(new Event(SIDEBAR_EVENT));
    } catch {
      // Ignora indisponibilidade de storage local
    }
  }

  const activeNav = getNavItemByPath(ADMIN_NAV_ITEMS, pathname);
  const roleLabel = session.role === "owner" ? "Proprietário" : "Adestrador";
  const displayName = session.displayName || session.email || "Administrador";
  const initials = getInitials(session.displayName, session.email);

  const renderSidebarContent = (isMobileDrawer = false) => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
        <div
          className={cn(
            "flex h-16 shrink-0 items-center border-b border-sidebar-border px-4",
            isCompact ? "justify-center px-2" : "justify-between"
          )}
        >
          <Link
            href="/admin"
            onClick={() => setMobileMenuOpen(false)}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring rounded-lg"
          >
            <BrandLogo variant="light" size="sm" collapsed={isCompact} />
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {ADMIN_NAV_GROUPS.map((group) => {
            const groupItems = ADMIN_NAV_ITEMS.filter((item) => item.group === group);
            return (
              <div key={group} className="space-y-1">
                {!isCompact && (
                  <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#C9BFA9]/70">
                    {group}
                  </p>
                )}

                {groupItems.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.href === "/admin"
                      ? pathname === "/admin"
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);

                  const linkNode = (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150 min-h-10",
                        isCompact && "justify-center px-0",
                        isActive
                          ? "bg-[#244333] text-white shadow-xs ring-1 ring-[#C9BFA9]/25"
                          : "text-sidebar-foreground/80 hover:bg-sidebar-accent/70 hover:text-white"
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-4.5 shrink-0 transition-colors",
                          isActive ? "text-[#C9BFA9]" : "text-sidebar-foreground/70 group-hover:text-white"
                        )}
                        strokeWidth={1.8}
                      />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </Link>
                  );

                  if (isCompact) {
                    return (
                      <Tooltip key={item.id}>
                        <TooltipTrigger render={linkNode} />
                        <TooltipContent side="right">{item.label}</TooltipContent>
                      </Tooltip>
                    );
                  }

                  return linkNode;
                })}
              </div>
            );
          })}
        </div>

        <div className="shrink-0 border-t border-sidebar-border p-3 space-y-2">
          {!isCompact && (
            <div className="rounded-xl bg-[#1D3729] px-3 py-2.5 text-xs border border-sidebar-border">
              <div className="flex items-center gap-2 font-medium text-[#F7F5F0]">
                <ShieldCheck className="size-3.5 text-[#C9BFA9]" />
                <span>Sessão Protegida ({roleLabel})</span>
              </div>
              <p className="mt-1 text-[11px] text-sidebar-foreground/70 truncate">
                Org: {session.orgId}
              </p>
            </div>
          )}

          <div className={cn("flex items-center gap-2", isCompact ? "justify-center" : "justify-between")}>
            {!isCompact && (
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium text-[#C9BFA9] hover:bg-sidebar-accent transition-colors"
              >
                <LogOut className="size-3.5" />
                <span>Sair</span>
              </button>
            )}

            {!isMobileDrawer && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={toggleCollapsed}
                aria-label={collapsed ? "Expandir menu lateral" : "Recolher menu lateral"}
                className="text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-white"
              >
                {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-background bg-paw-pattern text-foreground">
      {/* Menu Lateral Desktop */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 border-r border-sidebar-border transition-[width] duration-200 ease-out sticky top-0 h-screen",
          collapsed ? "w-[76px]" : "w-[264px]"
        )}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Coluna Principal */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Cabeçalho Superior */}
        <header className="sticky top-0 z-30 h-16 border-b border-border/85 bg-card/90 backdrop-blur-md px-3.5 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Drawer Mobile */}
            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="lg:hidden size-10 shrink-0"
                    aria-label="Abrir menu administrativo"
                  />
                }
              >
                <Menu className="size-4.5" />
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-[284px] border-sidebar-border bg-sidebar">
                <SheetHeader className="sr-only">
                  <SheetTitle>Navegação Administrativa</SheetTitle>
                  <SheetDescription>Menu principal do painel Jhon Dog Trainer</SheetDescription>
                </SheetHeader>
                {renderSidebarContent(true)}
              </SheetContent>
            </Sheet>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="lg:hidden">
                  <BrandLogo size="sm" collapsed />
                </span>
                <p className="text-sm font-semibold text-foreground truncate">
                  {activeNav?.label ?? "Painel Administrativo"}
                </p>
              </div>
              <p className="hidden sm:block text-xs text-muted-foreground truncate">
                {activeNav?.description ?? "Gestão profissional Jhon Dog Trainer"}
              </p>
            </div>
          </div>

          {/* Ações do Cabeçalho */}
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSearchOpen(true)}
              className="h-9 sm:w-56 justify-between gap-2 bg-background/80 text-muted-foreground hover:text-foreground px-2.5 sm:px-3"
              aria-label="Busca global"
            >
              <span className="inline-flex items-center gap-2 text-xs">
                <Search className="size-3.5" />
                <span className="hidden sm:inline">Buscar módulo...</span>
              </span>
              <kbd className="hidden md:inline-flex items-center rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                Ctrl K
              </kbd>
            </Button>

            <Badge
              variant="outline"
              className="hidden xl:inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-background text-xs font-normal text-muted-foreground"
            >
              <Clock className="size-3.5 text-sage" />
              <span>America/Recife</span>
            </Badge>

            {/* Central de Notificações */}
            <Sheet open={notificationsOpen} onOpenChange={setNotificationsOpen}>
              <SheetTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-9 relative"
                    aria-label="Central de notificações"
                  />
                }
              >
                <Bell className="size-4" />
                {unreadCount > 0 && (
                  <span
                    aria-label={`${unreadCount} notificações não lidas`}
                    className="absolute -top-1 -right-1 inline-flex min-w-4 h-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground"
                  >
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </SheetTrigger>
              <SheetContent side="right" className="w-full sm:max-w-md bg-card overflow-y-auto">
                <SheetHeader className="border-b border-border pb-4">
                  <SheetTitle>Central de Notificações</SheetTitle>
                  <SheetDescription>
                    Alertas operacionais de agendamentos, vídeos e prazos de tarefas.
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

            {/* Menu do Perfil */}
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-9 px-1.5 sm:px-2 gap-2 rounded-xl hover:bg-muted"
                    aria-label="Menu do perfil"
                  />
                }
              >
                <Avatar className="size-7 border border-primary/20">
                  <AvatarFallback className="bg-primary text-primary-foreground text-[11px] font-semibold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden md:inline text-xs font-medium text-foreground max-w-[140px] truncate">
                  {displayName}
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-foreground truncate">{displayName}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {roleLabel} · {session.email}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<Link href="/admin/configuracoes" />}>
                  Configurações e Alterar Senha
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void logout()} variant="destructive">
                  <LogOut className="size-3.5" />
                  <span>Encerrar sessão</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Conteúdo Principal */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-3.5 py-5 sm:px-6 sm:py-7">
          {children}
        </main>
      </div>

      <GlobalSearchDialog
        items={ADMIN_NAV_ITEMS}
        environmentLabel="Painel Administrativo"
        open={searchOpen}
        onOpenChange={setSearchOpen}
      />
    </div>
  );
}
