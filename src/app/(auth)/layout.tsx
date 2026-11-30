import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, CalendarCheck, ShieldCheck, Smartphone } from "lucide-react";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-[100dvh] w-full grid grid-cols-1 lg:grid-cols-[1.02fr_0.98fr] bg-[#F5F5F2] text-[#080A08] overflow-x-clip">
      {/* Painel Institucional Lateral (Desktop) — mesma identidade da landing */}
      <aside className="hidden lg:flex flex-col justify-between gap-6 landing-stage-bg text-[#F5F5F2] p-8 xl:p-12 border-r border-[#C6A64B]/20 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 landing-tactical-grid opacity-55 [mask-image:radial-gradient(ellipse_at_center,black_38%,transparent_88%)]"
        />

        {/* Cabeçalho institucional */}
        <div className="relative z-10 flex items-center justify-between gap-4 border-b border-[#C6A64B]/20 pb-4 shrink-0">
          <Link
            href="/"
            aria-label="JHON DOG TRAINER — Página inicial"
            className="group inline-flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A64B] rounded-lg min-w-0"
          >
            <Image
              src="/images/logo.png"
              alt="Logo oficial JHON DOG TRAINER"
              width={794}
              height={852}
              priority
              className="h-11 w-auto shrink-0 object-contain invert brightness-95 contrast-110 transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <div className="flex flex-col border-l border-[#C6A64B]/25 pl-3 min-w-0">
              <span className="font-heading text-xs xl:text-sm font-bold tracking-[0.18em] text-[#F5F5F2] uppercase leading-tight truncate">
                JHON DOG TRAINER
              </span>
              <span className="mt-0.5 text-[10px] font-medium tracking-[0.16em] text-[#C6A64B] uppercase leading-tight truncate">
                Portal Oficial
              </span>
            </div>
          </Link>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#C6A64B]/30 bg-[#101A10]/80 px-2.5 py-1 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#D8BD75]">
            Acesso Restrito
          </span>
        </div>

        {/* Bloco Central: Apresentação + Foto Oficial */}
        <div className="relative z-10 max-w-lg space-y-5 my-auto py-2">
          <div className="flex items-center gap-4 rounded-xl border border-[#C6A64B]/25 bg-[#101A10]/80 p-3.5 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.75)]">
            <div className="relative h-32 xl:h-36 w-auto aspect-[3/4] shrink-0 overflow-hidden rounded-lg border border-[#C6A64B]/30 bg-[#080A08]">
              <Image
                src="/images/amor.jpeg"
                alt="Jonathas Wilson, adestrador da JHON DOG TRAINER, com cão"
                width={828}
                height={1293}
                priority
                className="h-full w-full object-cover object-[50%_38%] brightness-95 contrast-105"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080A08]/60 via-transparent to-transparent"
              />
            </div>
            <div className="space-y-1.5 min-w-0">
              <p className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#C6A64B]">
                Jonathas Wilson
              </p>
              <p className="font-heading text-sm xl:text-base font-semibold text-[#F5F5F2] leading-snug">
                Mais que ensinar comandos.
              </p>
              <p className="text-xs text-[#F5F5F2]/75 leading-relaxed">
                Adestramento profissional e acompanhamento comportamental em um único ambiente.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <h1 className="font-heading text-2xl xl:text-[34px] font-bold tracking-[-0.02em] leading-[1.12] text-[#F5F5F2]">
              Disciplina, método e{" "}
              <span className="text-[#D8BD75]">acompanhamento contínuo.</span>
            </h1>
            <p className="text-sm text-[#F5F5F2]/75 leading-relaxed">
              Acesse prontuários individuais, planos de treinamento, tarefas com vídeo e agenda
              profissional com segurança.
            </p>
          </div>

          <ul className="space-y-2.5 pt-1 text-xs xl:text-sm text-[#F5F5F2]/85">
            <li className="flex items-center gap-3">
              <ShieldCheck className="size-4 shrink-0 text-[#C6A64B]" />
              <span>Prontuário completo por cão com evolução comportamental</span>
            </li>
            <li className="flex items-center gap-3">
              <CalendarCheck className="size-4 shrink-0 text-[#C6A64B]" />
              <span>Agenda organizada no fuso America/Recife sem dupla reserva</span>
            </li>
            <li className="flex items-center gap-3">
              <Smartphone className="size-4 shrink-0 text-[#C6A64B]" />
              <span>Área individual do tutor otimizada para o dia a dia no celular</span>
            </li>
          </ul>
        </div>

        {/* Rodapé institucional */}
        <div className="relative z-10 flex items-center justify-between gap-4 border-t border-[#C6A64B]/20 pt-4 text-[11px] text-[#F5F5F2]/60 shrink-0">
          <span className="font-semibold tracking-[0.14em] uppercase text-[#D8BD75]/85">
            JHON DOG TRAINER
          </span>
          <span>Proprietário · Adestrador · Tutor</span>
        </div>
      </aside>

      {/* Coluna do Formulário (Mobile + Desktop) */}
      <div className="flex min-h-[100dvh] lg:min-h-0 min-w-0 w-full flex-col justify-between bg-[#F5F5F2]">
        {/* Cabeçalho Mobile com identidade escura oficial */}
        <header className="lg:hidden flex items-center justify-between gap-2 bg-[#080A08] text-[#F5F5F2] border-b border-[#C6A64B]/25 px-3.5 sm:px-4 py-2.5 sm:py-3 shrink-0 min-w-0">
          <Link
            href="/"
            aria-label="JHON DOG TRAINER — Página inicial"
            className="inline-flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1"
          >
            <Image
              src="/images/logo.png"
              alt="Logo oficial JHON DOG TRAINER"
              width={794}
              height={852}
              priority
              className="h-8 sm:h-9 w-auto shrink-0 object-contain invert brightness-95 contrast-110"
            />
            <div className="flex flex-col border-l border-[#C6A64B]/25 pl-2 sm:pl-2.5 min-w-0">
              <span className="font-heading text-[10.5px] min-[360px]:text-[11px] font-bold tracking-[0.1em] min-[360px]:tracking-[0.14em] uppercase leading-tight truncate">
                JHON DOG TRAINER
              </span>
              <span className="text-[8px] min-[360px]:text-[8.5px] font-medium tracking-[0.12em] text-[#C6A64B] uppercase leading-tight truncate">
                Portal Oficial
              </span>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#C6A64B]/35 bg-[#101A10] px-2.5 py-1.5 text-[10.5px] sm:text-[11px] font-medium text-[#D8BD75] hover:border-[#D8BD75] transition-colors"
          >
            <ArrowLeft className="size-3.5 shrink-0" />
            <span>Início</span>
          </Link>
        </header>

        {/* Ação superior Desktop */}
        <div className="hidden lg:flex items-center justify-end px-10 pt-8 shrink-0">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#17251A]/75 hover:text-[#080A08] transition-colors"
          >
            <ArrowLeft className="size-3.5 text-[#C6A64B]" />
            <span>Voltar para página inicial</span>
          </Link>
        </div>

        {/* Área Central do Formulário */}
        <main className="w-full min-w-0 max-w-[440px] mx-auto my-auto px-3.5 sm:px-6 py-5 sm:py-10">
          {children}
        </main>

        {/* Rodapé discreto */}
        <footer className="px-4 sm:px-8 pb-5 pt-2 text-center text-[11px] text-[#17251A]/60 shrink-0">
          Ambiente seguro · Dados tratados conforme boas práticas de privacidade (LGPD)
        </footer>
      </div>
    </div>
  );
}
