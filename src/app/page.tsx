import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowRight,
  Handshake,
  Heart,
  LogIn,
  Shield,
  ShieldCheck,
} from "lucide-react";
import { getServerSession } from "@/lib/auth/session";
import { getDefaultRouteForRole } from "@/lib/auth/types";
import { isPlatformInitializedServer } from "@/lib/server/firebase-operations";
import { InstallAppButton } from "@/components/pwa/install-app-button";

export const metadata: Metadata = {
  title: {
    absolute: "JHON DOG TRAINER — Adestramento Profissional e Comportamento Canino",
  },
  description:
    "Mais que ensinar comandos. Disciplina, confiança e conexão. Adestramento profissional e comportamento canino.",
};

async function SessionRedirectGate() {
  const session = await getServerSession();
  if (session && session.role && session.orgId) {
    redirect(getDefaultRouteForRole(session.role));
  }
  return null;
}

async function FirstAccessCompactLink() {
  await connection();
  const initialized = await isPlatformInitializedServer();
  if (initialized) {
    return null;
  }
  return (
    <Link
      href="/primeiro-acesso"
      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#B9A04E]/35 bg-[#0C130E] px-4 py-2.5 text-xs font-medium text-[#B9A04E] transition-colors hover:border-[#B9A04E] hover:bg-[#142117]"
    >
      <ShieldCheck className="size-3.5" />
      <span>Configuração inicial</span>
    </Link>
  );
}

const PILLARS = [
  {
    icon: Shield,
    label: "Treinamento profissional",
  },
  {
    icon: Heart,
    label: "Bem-estar animal",
  },
  {
    icon: Handshake,
    label: "Conexão real",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] lg:min-h-[640px] w-full landing-stage-bg text-[#F4F4F0] flex flex-col justify-center overflow-x-clip selection:bg-[#B9A04E]/30 selection:text-[#F4F4F0]">
      <Suspense fallback={null}>
        <SessionRedirectGate />
      </Suspense>

      <main className="mx-auto w-full max-w-[440px] lg:max-w-[1160px] px-4 sm:px-6 lg:px-10 py-6 sm:py-8 lg:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-5 sm:gap-6 lg:gap-12 xl:gap-16 items-center">
          {/* MOBILE 1 — LOGO OFICIAL CENTRALIZADA E VALORIZADA */}
          <div className="lg:hidden flex flex-col items-center text-center animate-landing-rise">
            <Link
              href="/"
              aria-label="JHON DOG TRAINER"
              className="inline-flex flex-col items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A04E] rounded-lg"
            >
              <Image
                src="/images/logo.png"
                alt="Logo oficial JHON DOG TRAINER"
                width={794}
                height={852}
                priority
                className="h-[68px] sm:h-[76px] w-auto object-contain invert brightness-95 contrast-110"
              />
            </Link>
          </div>

          {/* MOBILE 2 / DESKTOP DIREITA — FOTOGRAFIA REAL LIMPA (SEM TEXTO, SEM ÁREA VAZIA) */}
          <div className="lg:order-2 flex justify-center lg:justify-end animate-landing-fade">
            {/* Mobile: proporção 4:5 calibrada garantindo Jonathas e o cachorro sorrindo 100% visíveis */}
            <div className="lg:hidden relative h-[min(46dvh,385px)] aspect-[4/5] w-auto max-w-full overflow-hidden rounded-xl border border-[#F4F4F0]/10 bg-[#0C130E]">
              <Image
                src="/images/amor.jpeg"
                alt="Jonathas Wilson, adestrador da JHON DOG TRAINER, com cão"
                width={828}
                height={1293}
                priority
                className="h-full w-full object-cover object-[50%_26%] contrast-[1.04] brightness-[0.97]"
              />
            </div>

            {/* Desktop: fotografia grande e natural em proporção 4:5 */}
            <div className="hidden lg:block relative h-[min(78dvh,640px)] aspect-[4/5] w-auto overflow-hidden rounded-2xl border border-[#F4F4F0]/10 bg-[#0C130E] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)]">
              <Image
                src="/images/amor.jpeg"
                alt="Jonathas Wilson, adestrador da JHON DOG TRAINER, com cão"
                width={828}
                height={1293}
                priority
                className="h-full w-full object-cover object-[50%_22%] contrast-[1.04] brightness-[0.97]"
              />
            </div>
          </div>

          {/* MOBILE 3 & 4 / DESKTOP ESQUERDA — LOGO (DESKTOP) + TÍTULO + DESCRIÇÃO + BOTÃO ÚNICO */}
          <section
            aria-labelledby="hero-heading"
            className="lg:order-1 flex flex-col items-start text-left space-y-4 lg:space-y-6 animate-landing-rise"
          >
            {/* Logo Desktop */}
            <Link
              href="/"
              aria-label="JHON DOG TRAINER"
              className="hidden lg:inline-flex items-center gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A04E] rounded-lg mb-1"
            >
              <Image
                src="/images/logo.png"
                alt="Logo oficial JHON DOG TRAINER"
                width={794}
                height={852}
                priority
                className="h-[74px] xl:h-[82px] w-auto object-contain invert brightness-95 contrast-110"
              />
              <div className="flex flex-col">
                <span className="font-heading text-base xl:text-lg font-bold tracking-[0.16em] text-[#F4F4F0] uppercase leading-tight">
                  JHON DOG TRAINER
                </span>
                <span className="mt-1 text-[10px] font-medium tracking-[0.18em] text-[#B9A04E] uppercase">
                  Adestramento &amp; Comportamento
                </span>
              </div>
            </Link>

            <div className="space-y-2.5 lg:space-y-3.5 w-full">
              <h1
                id="hero-heading"
                className="font-heading text-[24px] min-[375px]:text-[26px] sm:text-[28px] lg:text-[38px] xl:text-[44px] font-semibold tracking-[-0.02em] leading-[1.14] text-[#F4F4F0]"
              >
                <span className="block">Mais que ensinar comandos.</span>
                <span className="mt-0.5 block text-[#B9A04E]">
                  Disciplina, confiança e conexão.
                </span>
              </h1>

              <p className="text-sm lg:text-base text-[#F4F4F0]/72 font-normal leading-relaxed max-w-[420px]">
                Adestramento profissional e comportamento canino.
              </p>
            </div>

            {/* Único botão principal */}
            <div className="w-full lg:w-auto flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <Link
                href="/login"
                className="group inline-flex w-full lg:w-auto h-[54px] items-center justify-center gap-2.5 rounded-lg bg-[#B9A04E] px-7 lg:px-8 text-[13.5px] sm:text-sm font-bold tracking-[0.08em] uppercase text-[#080908] transition-all duration-200 hover:bg-[#CBB362] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A04E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080908]"
              >
                <LogIn className="size-4 stroke-[2.2] shrink-0" />
                <span>FAZER LOGIN AGORA</span>
                <ArrowRight className="size-4 stroke-[2.2] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>

              <InstallAppButton variant="landing" />

              <Suspense fallback={null}>
                <FirstAccessCompactLink />
              </Suspense>
            </div>

            {/* Diferenciais sutis e naturais, integrados sem espaço vazio artificial */}
            <div className="w-full pt-4 lg:pt-6 border-t border-[#F4F4F0]/10">
              <div className="grid grid-cols-3 gap-2 sm:gap-4">
                {PILLARS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="flex flex-col lg:flex-row items-center lg:items-center text-center lg:text-left gap-1.5 lg:gap-2"
                    >
                      <Icon
                        className="size-4 shrink-0 text-[#B9A04E] stroke-[1.6]"
                        aria-hidden="true"
                      />
                      <span className="text-[11px] lg:text-xs font-medium leading-tight text-[#F4F4F0]/75">
                        {item.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
