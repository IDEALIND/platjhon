"use client";

import Image from "next/image";
import {
  formatContractCityAndDate,
  type ContractRecord,
} from "@/types/contracts";

interface ContractDocumentViewProps {
  contract: ContractRecord;
}

function BlankOrValue({
  value,
  minWidthClass = "min-w-[160px]",
}: {
  value?: string | null;
  minWidthClass?: string;
}) {
  const clean = value?.trim();
  if (clean) {
    return (
      <span className="inline-block border-b border-neutral-800 px-1.5 font-semibold text-neutral-950">
        {clean}
      </span>
    );
  }
  return (
    <span
      className={`inline-block border-b border-neutral-700 align-baseline ${minWidthClass}`}
      aria-label="Campo em branco"
    >
      &nbsp;
    </span>
  );
}

function formatSignedDate(iso?: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Recife",
  }).format(date);
}

export function ContractDocumentView({ contract }: ContractDocumentViewProps) {
  const signedAtLabel = formatSignedDate(contract.signedAtIso);
  const displayClientName =
    contract.clientName.trim() || contract.clientSignedName?.trim() || "";
  const displayClientCpf =
    contract.clientCpf.trim() || contract.clientSignedCpf?.trim() || "";
  const displayCityAndDate =
    contract.cityAndDate.trim() ||
    formatContractCityAndDate(
      contract.createdAtIso ? new Date(contract.createdAtIso) : new Date()
    );

  return (
    <article className="contract-print-sheet mx-auto w-full max-w-[800px] rounded-xl border border-neutral-200 bg-white p-6 text-[13.5px] leading-relaxed text-neutral-900 shadow-sm sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
      {/* Cabeçalho institucional */}
      <header className="mb-6 flex flex-col items-center gap-2 border-b border-neutral-200 pb-4 text-center">
        <div className="flex items-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-lg bg-[#0d1610] p-1.5 print:bg-neutral-900">
            <Image
              src="/images/logo.png"
              alt="JHON DOG TRAINER"
              width={40}
              height={40}
              className="h-full w-full object-contain"
              unoptimized
            />
          </div>
          <div className="text-left">
            <p className="text-xs font-bold tracking-[0.14em] text-neutral-900 uppercase">
              JHON DOG TRAINER
            </p>
            <p className="text-[11px] text-neutral-500">
              Adestramento Profissional e Comportamento Canino
            </p>
          </div>
        </div>
        <h1 className="mt-2 text-center text-[15px] font-bold tracking-wide text-neutral-950 uppercase sm:text-base">
          CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE ADESTRAMENTO CANINO
        </h1>
      </header>

      {/* Partes */}
      <section className="space-y-4">
        <p className="font-semibold text-neutral-900">
          Pelo presente instrumento particular, de um lado:
        </p>

        <div className="space-y-1">
          <p className="font-bold text-neutral-950 uppercase">CONTRATADO:</p>
          <p>
            Nome: <span className="font-medium">{contract.contractorName}</span>
          </p>
          <p>
            CPF/CNPJ:{" "}
            <span className="font-medium">{contract.contractorDocument}</span>
          </p>
          <p>
            Endereço:{" "}
            <span className="font-medium">{contract.contractorAddress}</span>
          </p>
          <p>
            Telefone/E-mail:{" "}
            <span className="font-medium">{contract.contractorContact}</span>
          </p>
        </div>

        <p>E, de outro lado:</p>

        <div className="space-y-1.5">
          <p className="font-bold text-neutral-950 uppercase">CONTRATANTE:</p>
          <p>
            Nome: <BlankOrValue value={displayClientName} minWidthClass="min-w-[260px] sm:min-w-[360px]" />
          </p>
          <p>
            CPF: <BlankOrValue value={displayClientCpf} minWidthClass="min-w-[200px] sm:min-w-[260px]" />
          </p>
          <p>
            Endereço: <BlankOrValue value={contract.clientAddress} minWidthClass="min-w-[250px] sm:min-w-[380px]" />
          </p>
          <p>
            Telefone/E-mail:{" "}
            <BlankOrValue value={contract.clientContact} minWidthClass="min-w-[230px] sm:min-w-[340px]" />
          </p>
        </div>

        <p className="pt-1 font-medium text-neutral-900">
          Têm entre si justo e contratado o presente{" "}
          <strong>Contrato de Prestação de Serviços de Adestramento Canino</strong>,
          que se regerá pelas cláusulas e condições seguintes:
        </p>
      </section>

      {/* Cláusula 1 */}
      <section className="mt-6 space-y-2">
        <h2 className="text-[13.5px] font-bold text-neutral-950 uppercase">
          CLÁUSULA 1ª – DO OBJETO
        </h2>
        <p>
          1.1. O presente contrato tem como objeto a prestação de serviços
          profissionais de{" "}
          <strong>adestramento e modificação comportamental canino</strong>, a
          serem realizados pelo CONTRATADO ao animal de propriedade do
          CONTRATANTE.
        </p>
        <p>1.2. Identificação do animal:</p>
        <ul className="list-disc space-y-1.5 pl-6">
          <li>
            Nome: <BlankOrValue value={contract.dogName} minWidthClass="min-w-[180px] sm:min-w-[240px]" />
          </li>
          <li>
            Raça: <BlankOrValue value={contract.dogBreed} minWidthClass="min-w-[180px] sm:min-w-[240px]" />
          </li>
          <li>
            Idade: <BlankOrValue value={contract.dogAge} minWidthClass="min-w-[140px] sm:min-w-[200px]" />
          </li>
          <li>
            Sexo: <BlankOrValue value={contract.dogSex} minWidthClass="min-w-[140px] sm:min-w-[200px]" />
          </li>
          <li>
            Condições de saúde declaradas:{" "}
            <BlankOrValue value={contract.dogHealth} minWidthClass="min-w-[200px] sm:min-w-[280px]" />
          </li>
        </ul>
      </section>

      {/* Cláusula 2 */}
      <section className="mt-6 space-y-2">
        <h2 className="text-[13.5px] font-bold text-neutral-950 uppercase">
          CLÁUSULA 2ª – DA METODOLOGIA
        </h2>
        <p>
          2.1. O CONTRATADO compromete-se a utilizar técnicas adequadas, éticas e
          seguras de adestramento, podendo empregar métodos de reforços,
          condicionamento comportamental e demais técnicas compatíveis com o
          bem-estar animal.
        </p>
        <p>
          2.2. O CONTRATANTE declara estar ciente de que o resultado depende
          diretamente:
        </p>
        <ul className="list-disc space-y-1 pl-6">
          <li>Da regularidade das aulas;</li>
          <li>Da participação ativa do tutor;</li>
          <li>Da continuidade dos exercícios em ambiente doméstico;</li>
          <li>Das características individuais do animal.</li>
        </ul>
        <p>
          2.3. O CONTRATADO garante resultado absoluto, com a participação dos
          tutores nas aulas.
        </p>
      </section>

      {/* Cláusula 3 */}
      <section className="mt-6 space-y-1.5">
        <h2 className="text-[13.5px] font-bold text-neutral-950 uppercase">
          CLÁUSULA 3ª – DAS OBRIGAÇÕES DO CONTRATADO
        </h2>
        <p>3.1. Ministrar as aulas nos dias e horários previamente ajustados.</p>
        <p>
          3.2. Orientar o CONTRATANTE quanto às práticas de manejo e continuidade
          dos treinos.
        </p>
        <p>
          3.3. Zelar pela integridade física do animal durante as sessões.
        </p>
        <p>
          3.4. Manter postura ética e profissional durante toda a execução do
          contrato.
        </p>
      </section>

      {/* Cláusula 4 */}
      <section className="mt-6 space-y-1.5">
        <h2 className="text-[13.5px] font-bold text-neutral-950 uppercase">
          CLÁUSULA 4ª – DAS OBRIGAÇÕES DO CONTRATANTE
        </h2>
        <p>
          4.1. Informar com veracidade o histórico comportamental e de saúde do
          animal.
        </p>
        <p>4.2. Manter o cartão de vacinação atualizado.</p>
        <p>
          4.3. Garantir ambiente seguro para a realização das aulas (quando
          realizadas em domicílio).
        </p>
        <p>
          4.4. Aplicar corretamente as orientações fornecidas pelo CONTRATADO.
        </p>
        <p>4.5. Efetuar o pagamento conforme pactuado neste instrumento.</p>
      </section>

      {/* Cláusula 5 */}
      <section className="mt-6 space-y-2">
        <h2 className="text-[13.5px] font-bold text-neutral-950 uppercase">
          CLÁUSULA 5ª – DO PRAZO
        </h2>
        <p>
          5.1. O presente contrato terá duração de{" "}
          <BlankOrValue value={contract.sessionsCount} minWidthClass="min-w-[54px]" />{" "}
          sessões, iniciando-se em{" "}
          <BlankOrValue value={contract.startDate} minWidthClass="min-w-[96px]" /> e
          encerrando-se após a realização da última sessão contratada.
        </p>
        <p>
          5.2. Em caso de ausência do CONTRATANTE, o cancelamento deverá ser
          comunicado com antecedência mínima de 3 horas, sob pena de
          considerar-se a aula como realizada.
        </p>
      </section>

      {/* Cláusula 6 */}
      <section className="mt-6 space-y-2">
        <h2 className="text-[13.5px] font-bold text-neutral-950 uppercase">
          CLÁUSULA 6ª – DO VALOR E FORMA DE PAGAMENTO
        </h2>
        <p>
          6.1. Pelos serviços prestados, o CONTRATANTE pagará ao CONTRATADO o
          valor total de R${" "}
          <BlankOrValue value={contract.totalValue} minWidthClass="min-w-[110px]" />,
          podendo ser pago da seguinte forma:
        </p>
        <div className="space-y-1 pl-2">
          <p>
            <span className="font-mono font-semibold">
              ({contract.paymentMethod === "cash" ? "X" : " "})
            </span>{" "}
            À vista
          </p>
          <p>
            <span className="font-mono font-semibold">
              ({contract.paymentMethod === "installments" ? "X" : " "})
            </span>{" "}
            Parcelado em{" "}
            <BlankOrValue
              value={
                contract.paymentMethod === "installments"
                  ? contract.installmentsCount
                  : ""
              }
              minWidthClass="min-w-[44px]"
            />{" "}
            vezes de R${" "}
            <BlankOrValue
              value={
                contract.paymentMethod === "installments"
                  ? contract.installmentValue
                  : ""
              }
              minWidthClass="min-w-[100px]"
            />
          </p>
        </div>
        <p>6.2. O não pagamento na data acordada poderá implicar:</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>Suspensão das aulas;</li>
          <li>Multa de 2%;</li>
          <li>Juros de 1% ao mês;</li>
          <li>Correção monetária conforme índice legal aplicável;</li>
          <li>O valor deverá ser pago logo no primeiro dia de aula;</li>
          <li>
            Nos demais meses o valor deverá ser efetuado na última aula do
            pacote.
          </li>
        </ul>
      </section>

      {/* Cláusula 7 */}
      <section className="mt-6 space-y-2">
        <h2 className="text-[13.5px] font-bold text-neutral-950 uppercase">
          CLÁUSULA 7ª – DA RESPONSABILIDADE
        </h2>
        <p>
          7.1. O CONTRATANTE é o único responsável por quaisquer danos causados
          pelo animal a terceiros antes, durante ou após as sessões de
          adestramento.
        </p>
        <p>7.2. O CONTRATADO não se responsabiliza por:</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>Doenças pré-existentes não informadas;</li>
          <li>Problemas decorrentes da não aplicação das orientações;</li>
          <li>Fatores externos alheios à sua atuação profissional.</li>
        </ul>
      </section>

      {/* Cláusula 8 */}
      <section className="mt-6 space-y-2">
        <h2 className="text-[13.5px] font-bold text-neutral-950 uppercase">
          CLÁUSULA 8ª – DA RESCISÃO
        </h2>
        <p>
          8.1. O presente contrato poderá ser rescindido por qualquer das partes
          mediante aviso prévio de 10 dias.
        </p>
        <p>
          8.2. Em caso de desistência pelo CONTRATANTE após iniciado o serviço,
          não haverá devolução proporcional de valores já utilizados, podendo
          haver retenção de taxa administrativa de 10%.
        </p>
      </section>

      {/* Cláusula 9 */}
      <section className="mt-6 space-y-2">
        <h2 className="text-[13.5px] font-bold text-neutral-950 uppercase">
          CLÁUSULA 9ª – DO USO DE IMAGEM
        </h2>
        <p>
          9.1. O CONTRATANTE autoriza{" "}
          <span className="font-mono font-semibold">
            ({contract.imageUsageAuthorized === "yes" ? "X" : " "})
          </span>{" "}
          SIM{" "}
          <span className="font-mono font-semibold">
            ({contract.imageUsageAuthorized === "no" ? "X" : " "})
          </span>{" "}
          NÃO o uso de imagens e vídeos das aulas para fins de divulgação
          profissional do CONTRATADO, sem ônus.
        </p>
      </section>

      {/* Cláusula 10 e Assinaturas */}
      <section className="mt-6 space-y-4">
        <h2 className="text-[13.5px] font-bold text-neutral-950 uppercase">
          CLÁUSULA 10ª – DO FORO
        </h2>
        <p>
          10.1. Para dirimir quaisquer controvérsias oriundas deste contrato, as
          partes elegem o foro da comarca de Recife/PE, renunciando a qualquer
          outro, por mais privilegiado que seja.
        </p>
        <p className="pt-1">
          E por estarem justas e contratadas, firmam o presente instrumento em
          duas vias de igual teor.
        </p>
        <p className="pt-2">
          Local e data:{" "}
          <BlankOrValue
            value={displayCityAndDate}
            minWidthClass="min-w-[220px] sm:min-w-[300px]"
          />
        </p>

        <div className="mt-8 grid gap-8 pt-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex h-16 items-end border-b border-neutral-800 pb-1">
              <span className="font-serif text-base italic text-neutral-800">
                {contract.contractorName}
              </span>
            </div>
            <p className="text-xs font-bold tracking-wide text-neutral-900 uppercase">
              CONTRATADO
            </p>
            <p className="text-[11px] text-neutral-600">
              {contract.contractorName} · CNPJ {contract.contractorDocument}
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex h-16 items-end justify-center border-b border-neutral-800 pb-1">
              {contract.clientSignatureDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={contract.clientSignatureDataUrl}
                  alt="Assinatura do contratante"
                  className="max-h-14 max-w-full object-contain"
                />
              ) : contract.status === "signed" && contract.clientSignedName ? (
                <span className="font-serif text-base italic text-neutral-900">
                  {contract.clientSignedName}
                </span>
              ) : null}
            </div>
            <p className="text-xs font-bold tracking-wide text-neutral-900 uppercase">
              CONTRATANTE
            </p>
            {contract.status === "signed" ? (
              <p className="text-[11px] text-neutral-600">
                Assinado digitalmente por{" "}
                <strong>{contract.clientSignedName || displayClientName}</strong>
                {contract.clientSignedCpf ? ` · CPF ${contract.clientSignedCpf}` : ""}
                {signedAtLabel ? ` em ${signedAtLabel}` : ""}
              </p>
            ) : (
              <p className="text-[11px] text-neutral-500">
                {displayClientName || "Aguardando assinatura do contratante"}
              </p>
            )}
          </div>
        </div>
      </section>
    </article>
  );
}
