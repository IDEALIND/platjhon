"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  FilePenLine,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ContractDocumentView } from "@/modules/contracts/components/contract-document-view";
import { ContractFormDialog } from "@/modules/contracts/components/contract-form-dialog";
import { SignaturePad } from "@/modules/contracts/components/signature-pad";
import {
  deleteContractViaServer,
  fetchContractsList,
  signContractViaServer,
} from "@/modules/contracts/contracts-service";
import {
  DEFAULT_CONTRACTOR_INFO,
  formatContractCityAndDate,
  type ContractImageConsent,
  type ContractRecord,
} from "@/types/contracts";

interface ContractsViewProps {
  mode: "admin" | "tutor";
}

function createBlankPreviewContract(orgId: string): ContractRecord {
  const now = new Date().toISOString();
  return {
    id: "blank-template",
    organizationId: orgId,
    tutorId: null,
    dogId: null,
    ...DEFAULT_CONTRACTOR_INFO,
    clientName: "",
    clientCpf: "",
    clientAddress: "",
    clientContact: "",
    dogName: "",
    dogBreed: "",
    dogAge: "",
    dogSex: "",
    dogHealth: "",
    sessionsCount: "",
    startDate: "",
    totalValue: "",
    paymentMethod: "",
    installmentsCount: "",
    installmentValue: "",
    imageUsageAuthorized: "",
    cityAndDate: formatContractCityAndDate(),
    status: "pending_signature",
    clientSignatureDataUrl: null,
    clientSignedName: null,
    clientSignedCpf: null,
    signedAtIso: null,
    createdByUid: "",
    createdAtIso: now,
    updatedAtIso: now,
  };
}

function formatDateBr(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Recife",
  }).format(d);
}

export function ContractsView({ mode }: ContractsViewProps) {
  const { user, claims } = useAuth();
  const orgId = claims.orgId ?? "";

  const [contracts, setContracts] = useState<ContractRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [signError, setSignError] = useState<string | null>(null);

  // Modal de criação/edição (admin)
  const [formOpen, setFormOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<ContractRecord | null>(
    null
  );

  // Modal de visualização / impressão / assinatura
  const [viewingContract, setViewingContract] = useState<ContractRecord | null>(
    null
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Estado da assinatura digital
  const [signerName, setSignerName] = useState("");
  const [signerCpf, setSignerCpf] = useState("");
  const [signerImageConsent, setSignerImageConsent] =
    useState<ContractImageConsent>("");
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [signing, setSigning] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetchContractsList()
      .then((items) => {
        if (active) setContracts(items);
      })
      .catch((err) => {
        if (active) {
          setBanner({
            type: "error",
            text:
              err instanceof Error ? err.message : "Erro ao carregar contratos.",
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const openViewer = (contract: ContractRecord) => {
    setViewingContract(contract);
    setSignerName(contract.clientName || user?.displayName || "");
    setSignerCpf(contract.clientCpf || "");
    setSignerImageConsent(contract.imageUsageAuthorized || "");
    setSignatureDataUrl(null);
    setAcceptedTerms(false);
    setSignError(null);
  };

  const filteredContracts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return contracts;
    return contracts.filter((c) => {
      const haystack = [
        c.clientName,
        c.clientSignedName,
        c.clientCpf,
        c.dogName,
        c.dogBreed,
        c.totalValue,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [contracts, search]);

  const signedCount = useMemo(
    () => contracts.filter((c) => c.status === "signed").length,
    [contracts]
  );
  const pendingCount = contracts.length - signedCount;

  const handleSaved = (saved: ContractRecord) => {
    setContracts((prev) => {
      const exists = prev.some((c) => c.id === saved.id);
      if (exists) {
        return prev.map((c) => (c.id === saved.id ? saved : c));
      }
      return [saved, ...prev];
    });
    setBanner({ type: "success", text: "Contrato salvo com sucesso." });
  };

  const handleDelete = async (contract: ContractRecord) => {
    if (!window.confirm("Deseja realmente excluir este contrato?")) return;
    setDeletingId(contract.id);
    try {
      await deleteContractViaServer(contract.id);
      setContracts((prev) => prev.filter((c) => c.id !== contract.id));
      if (viewingContract?.id === contract.id) {
        setViewingContract(null);
      }
      setBanner({ type: "success", text: "Contrato excluído." });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Não foi possível excluir.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleSignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewingContract || viewingContract.id === "blank-template") return;
    setSignError(null);
    if (signerName.trim().length < 2) {
      setSignError("Informe o nome completo do contratante.");
      return;
    }
    if (!signatureDataUrl) {
      setSignError("Faça sua assinatura no quadro antes de confirmar.");
      return;
    }
    if (!acceptedTerms) {
      setSignError(
        "Marque a caixa confirmando que leu e concorda com o contrato."
      );
      return;
    }

    setSigning(true);
    try {
      const updated = await signContractViaServer({
        contractId: viewingContract.id,
        clientSignedName: signerName.trim(),
        clientSignedCpf: signerCpf.trim(),
        clientSignatureDataUrl: signatureDataUrl,
        imageUsageAuthorized: signerImageConsent,
      });
      handleSaved(updated);
      setViewingContract(updated);
      setBanner({ type: "success", text: "Contrato assinado com sucesso!" });
    } catch (err) {
      setSignError(
        err instanceof Error ? err.message : "Erro ao assinar contrato."
      );
    } finally {
      setSigning(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {mode === "admin" ? "Contratos de Adestramento" : "Meus Contratos"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {mode === "admin"
              ? "Crie contratos com campos editáveis ou em branco, envie para assinatura digital do tutor e imprima em PDF."
              : "Leia seu contrato de prestação de serviços, assine pelo celular ou baixe em PDF."}
          </p>
        </div>

        {mode === "admin" ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => openViewer(createBlankPreviewContract(orgId))}
            >
              <Printer className="mr-2 size-4" />
              Modelo em branco
            </Button>
            <Button
              type="button"
              onClick={() => {
                setEditingContract(null);
                setFormOpen(true);
              }}
            >
              <Plus className="mr-2 size-4" />
              Novo contrato
            </Button>
          </div>
        ) : null}
      </div>

      {/* Banner de feedback */}
      {banner ? (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-sm ${
            banner.type === "error"
              ? "border-destructive/30 bg-destructive/10 text-destructive"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs underline opacity-80 hover:opacity-100"
          >
            Fechar
          </button>
        </div>
      ) : null}

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="card-surface">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              Total de contratos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-foreground">
              {contracts.length}
            </p>
          </CardContent>
        </Card>

        <Card className="card-surface">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              Aguardando assinatura
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-amber-700">{pendingCount}</p>
          </CardContent>
        </Card>

        <Card className="card-surface">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground uppercase">
              Assinados
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-emerald-700">{signedCount}</p>
          </CardContent>
        </Card>
      </div>

      {/* Busca (Admin) */}
      {mode === "admin" && contracts.length > 0 ? (
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por cliente, cão, CPF ou valor..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      ) : null}

      {/* Lista de contratos */}
      {loading ? (
        <div className="flex items-center justify-center py-14 text-sm text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin" />
          Carregando contratos...
        </div>
      ) : filteredContracts.length === 0 ? (
        <Card className="card-surface">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <FileText className="size-6" />
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-foreground">
                {mode === "admin"
                  ? "Nenhum contrato cadastrado ainda"
                  : "Nenhum contrato disponível no momento"}
              </p>
              <p className="max-w-md text-sm text-muted-foreground">
                {mode === "admin"
                  ? "Clique em “Novo contrato” para gerar um contrato preenchido ou com campos em branco, ou clique em “Modelo em branco” para imprimir direto."
                  : "Quando o adestrador enviar o seu contrato, ele aparecerá aqui para leitura e assinatura."}
              </p>
            </div>
            {mode === "admin" ? (
              <Button
                type="button"
                onClick={() => {
                  setEditingContract(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="mr-2 size-4" />
                Criar primeiro contrato
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredContracts.map((contract) => {
            const isSigned = contract.status === "signed";
            const clientLabel =
              contract.clientName.trim() ||
              contract.clientSignedName?.trim() ||
              "Contratante em branco";
            const dogLabel = contract.dogName.trim() || "Cão em branco";

            return (
              <Card key={contract.id} className="card-surface">
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
                        {clientLabel}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Cão: <span className="font-medium text-foreground">{dogLabel}</span>
                        {contract.dogBreed ? ` · ${contract.dogBreed}` : ""}
                      </p>
                    </div>
                    {isSigned ? (
                      <Badge className="shrink-0 bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
                        <CheckCircle2 className="mr-1 size-3" />
                        Assinado
                      </Badge>
                    ) : (
                      <Badge className="shrink-0 bg-amber-100 text-amber-800 hover:bg-amber-100">
                        <Clock className="mr-1 size-3" />
                        Aguardando assinatura
                      </Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/45 p-2.5 text-xs">
                    <div>
                      <span className="block text-muted-foreground">Sessões</span>
                      <span className="font-semibold text-foreground">
                        {contract.sessionsCount || "Em branco"}
                      </span>
                    </div>
                    <div>
                      <span className="block text-muted-foreground">Valor</span>
                      <span className="font-semibold text-foreground">
                        {contract.totalValue ? `R$ ${contract.totalValue}` : "Em branco"}
                      </span>
                    </div>
                    <div>
                      <span className="block text-muted-foreground">Criado em</span>
                      <span className="font-semibold text-foreground">
                        {formatDateBr(contract.createdAtIso)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant={
                        mode === "tutor" && !isSigned ? "default" : "outline"
                      }
                      onClick={() => openViewer(contract)}
                    >
                      {mode === "tutor" && !isSigned ? (
                        <>
                          <FilePenLine className="mr-1.5 size-3.5" />
                          Ler e assinar
                        </>
                      ) : (
                        <>
                          <FileText className="mr-1.5 size-3.5" />
                          Visualizar / PDF
                        </>
                      )}
                    </Button>

                    {mode === "admin" ? (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingContract(contract);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil className="mr-1.5 size-3.5" />
                          Editar
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={deletingId === contract.id}
                          onClick={() => handleDelete(contract)}
                          className="text-destructive hover:text-destructive"
                        >
                          {deletingId === contract.id ? (
                            <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="mr-1.5 size-3.5" />
                          )}
                          Excluir
                        </Button>
                      </>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal Criar / Editar (Admin) */}
      {mode === "admin" ? (
        <ContractFormDialog
          key={`${editingContract?.id ?? "new"}-${formOpen ? "open" : "closed"}`}
          open={formOpen}
          onOpenChange={setFormOpen}
          orgId={orgId}
          initialContract={editingContract}
          onSaved={handleSaved}
        />
      ) : null}

      {/* Modal Visualizar / Imprimir PDF / Assinar */}
      <Dialog
        open={Boolean(viewingContract)}
        onOpenChange={(open) => {
          if (!open) setViewingContract(null);
        }}
      >
        <DialogContent className="contract-viewer-dialog max-h-[92vh] overflow-y-auto sm:max-w-4xl print:max-h-none print:overflow-visible print:border-0 print:p-0 print:shadow-none">
          {viewingContract ? (
            <>
              <DialogHeader className="print:hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
                  <div>
                    <DialogTitle>
                      {viewingContract.id === "blank-template"
                        ? "Modelo de Contrato em Branco"
                        : "Contrato de Prestação de Serviços"}
                    </DialogTitle>
                    <DialogDescription>
                      Use “Imprimir / Salvar PDF” para gerar o documento em A4 ou colete a assinatura digital abaixo.
                    </DialogDescription>
                  </div>
                  <Button type="button" variant="outline" onClick={handlePrint}>
                    <Printer className="mr-2 size-4" />
                    Imprimir / Salvar PDF
                  </Button>
                </div>
              </DialogHeader>

              <div className="mt-2">
                <ContractDocumentView contract={viewingContract} />
              </div>

              {/* Área de assinatura digital (quando ainda não assinado e salvo no banco) */}
              {viewingContract.id !== "blank-template" &&
              viewingContract.status !== "signed" ? (
                <form
                  onSubmit={handleSignSubmit}
                  className="mt-6 space-y-4 rounded-xl border border-primary/25 bg-muted/35 p-4 sm:p-5 print:hidden"
                >
                  <div>
                    <h3 className="text-sm font-bold text-foreground">
                      Assinatura Digital do Contratante
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Preencha seus dados, escolha a autorização de uso de imagem (Cláusula 9ª) e assine no quadro abaixo.
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="signer-name">Nome completo *</Label>
                      <Input
                        id="signer-name"
                        required
                        value={signerName}
                        onChange={(e) => setSignerName(e.target.value)}
                        placeholder="Seu nome completo"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="signer-cpf">CPF</Label>
                      <Input
                        id="signer-cpf"
                        value={signerCpf}
                        onChange={(e) => setSignerCpf(e.target.value)}
                        placeholder="000.000.000-00"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label>
                      Cláusula 9ª — Autoriza o uso de imagens e vídeos das aulas para divulgação profissional?
                    </Label>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          signerImageConsent === "yes" ? "default" : "outline"
                        }
                        onClick={() => setSignerImageConsent("yes")}
                      >
                        ( {signerImageConsent === "yes" ? "X" : " "} ) SIM
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          signerImageConsent === "no" ? "default" : "outline"
                        }
                        onClick={() => setSignerImageConsent("no")}
                      >
                        ( {signerImageConsent === "no" ? "X" : " "} ) NÃO
                      </Button>
                    </div>
                  </div>

                  <SignaturePad
                    value={signatureDataUrl}
                    onChange={setSignatureDataUrl}
                    disabled={signing}
                  />

                  <label className="flex items-start gap-2.5 text-xs text-foreground">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 size-4 rounded border-border accent-primary"
                    />
                    <span>
                      Declaro que li integralmente e concordo com todas as 10 cláusulas deste Contrato de Prestação de Serviços de Adestramento Canino.
                    </span>
                  </label>

                  {signError ? (
                    <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                      {signError}
                    </div>
                  ) : null}

                  <div className="flex justify-end">
                    <Button type="submit" disabled={signing}>
                      {signing ? (
                        <>
                          <Loader2 className="mr-2 size-4 animate-spin" />
                          Registrando assinatura...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="mr-2 size-4" />
                          Confirmar e assinar contrato
                        </>
                      )}
                    </Button>
                  </div>
                </form>
              ) : null}
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
