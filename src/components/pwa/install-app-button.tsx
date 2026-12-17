"use client";

import * as React from "react";
import { Download, MoreVertical, PlusSquare, Share, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

let cachedInstallPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<(event: BeforeInstallPromptEvent | null) => void>();

function setGlobalInstallPrompt(event: BeforeInstallPromptEvent | null) {
  cachedInstallPrompt = event;
  for (const listener of promptListeners) {
    listener(event);
  }
}

let swRegistered = false;

interface InstallAppButtonProps {
  variant?: "landing" | "header";
  className?: string;
}

function subscribeStandalone(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia("(display-mode: standalone)");
  mql.addEventListener("change", callback);
  window.addEventListener("appinstalled", callback);
  return () => {
    mql.removeEventListener("change", callback);
    window.removeEventListener("appinstalled", callback);
  };
}

function getStandaloneSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((window.navigator as { standalone?: boolean }).standalone)
  );
}

export function InstallAppButton({
  variant = "header",
  className,
}: InstallAppButtonProps) {
  const [installPrompt, setInstallPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(() => cachedInstallPrompt);
  const [installedNow, setInstalledNow] = React.useState(false);
  const [guideOpen, setGuideOpen] = React.useState(false);

  const isStandalone = React.useSyncExternalStore(
    subscribeStandalone,
    getStandaloneSnapshot,
    () => false
  );

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    // Registrar Service Worker uma única vez para habilitar instalação PWA
    if (!swRegistered && "serviceWorker" in navigator) {
      swRegistered = true;
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignora silenciosamente se o navegador bloquear SW em modo privado
      });
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setGlobalInstallPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setGlobalInstallPrompt(null);
      setInstalledNow(true);
      setGuideOpen(false);
    };

    const listener = (ev: BeforeInstallPromptEvent | null) => {
      setInstallPrompt(ev);
    };
    promptListeners.add(listener);

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      promptListeners.delete(listener);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  if (isStandalone || installedNow) {
    return null;
  }

  const isIos =
    typeof window !== "undefined" &&
    /iPad|iPhone|iPod/.test(window.navigator.userAgent || "");

  async function handleClick() {
    const promptEvent = installPrompt ?? cachedInstallPrompt;
    if (promptEvent) {
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice.outcome === "accepted") {
          setGlobalInstallPrompt(null);
          setInstalledNow(true);
        }
        return;
      } catch {
        // Cai para o guia manual se o navegador recusar o prompt programático
      }
    }
    setGuideOpen(true);
  }

  return (
    <>
      {variant === "landing" ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className={`inline-flex w-full lg:w-auto h-[54px] items-center justify-center gap-2 rounded-lg border border-[#F4F4F0]/22 bg-[#142117]/75 px-5 text-[13px] font-semibold tracking-[0.04em] text-[#F4F4F0] transition-colors hover:border-[#B9A04E]/60 hover:bg-[#1A2B1E] active:scale-[0.985] ${className ?? ""}`}
        >
          <Download className="size-4 text-[#B9A04E] shrink-0" />
          <span>Baixar App</span>
        </button>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void handleClick()}
          className={`h-9 gap-1.5 rounded-lg border-primary/25 bg-background/90 px-2.5 sm:px-3 text-xs font-medium text-foreground hover:bg-primary/10 hover:text-primary ${className ?? ""}`}
        >
          <Download className="size-3.5 text-primary shrink-0" />
          <span className="hidden sm:inline">Baixar App</span>
          <span className="sm:hidden">App</span>
        </Button>
      )}

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Smartphone className="size-5" />
            </div>
            <DialogTitle>Instalar App JHON DOG TRAINER</DialogTitle>
            <DialogDescription>
              Tenha o ícone oficial na tela inicial do seu celular ou computador para abrir em 1 toque.
            </DialogDescription>
          </DialogHeader>

          {isIos ? (
            <ol className="space-y-3 rounded-xl border border-border bg-muted/35 p-4 text-sm text-foreground">
              <li className="flex items-start gap-2.5">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  1
                </span>
                <span>
                  No Safari, toque no botão{" "}
                  <strong className="inline-flex items-center gap-1">
                    Compartilhar <Share className="size-3.5 text-primary" />
                  </strong>{" "}
                  na barra inferior.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  2
                </span>
                <span>
                  Role para baixo e toque em{" "}
                  <strong className="inline-flex items-center gap-1">
                    Adicionar à Tela de Início{" "}
                    <PlusSquare className="size-3.5 text-primary" />
                  </strong>{" "}
                  e depois em <strong>Adicionar</strong>.
                </span>
              </li>
            </ol>
          ) : (
            <ol className="space-y-3 rounded-xl border border-border bg-muted/35 p-4 text-sm text-foreground">
              <li className="flex items-start gap-2.5">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  1
                </span>
                <span>
                  Toque no menu do navegador{" "}
                  <strong className="inline-flex items-center gap-0.5">
                    (<MoreVertical className="size-3.5 text-primary" />)
                  </strong>{" "}
                  no canto superior direito.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  2
                </span>
                <span>
                  Escolha <strong>Instalar aplicativo</strong> ou{" "}
                  <strong>Adicionar à tela inicial</strong> e confirme.
                </span>
              </li>
            </ol>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
