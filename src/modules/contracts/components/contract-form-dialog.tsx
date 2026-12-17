"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Eraser, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createContractViaServer,
  updateContractViaServer,
} from "@/modules/contracts/contracts-service";
import { fetchDogsByTutor, fetchTutorsPage } from "@/modules/crm/crm-service";
import {
  DEFAULT_CONTRACTOR_INFO,
  formatContractCityAndDate,
  type ContractDraftInput,
  type ContractImageConsent,
  type ContractPaymentMethod,
  type ContractRecord,
} from "@/types/contracts";
import type { DogRecord, TutorRecord } from "@/types/crm";

interface ContractFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  initialContract?: ContractRecord | null;
  onSaved: (contract: ContractRecord) => void;
}

function emptyDraft(): ContractDraftInput {
  return {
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
  };
}

function formatDogAgeForContract(dog: DogRecord): string {
  if (typeof dog.ageMonths === "number" && dog.ageMonths > 0) {
    if (dog.ageMonths >= 12) {
      const years = Math.floor(dog.ageMonths / 12);
      const rem = dog.ageMonths % 12;
      if (rem === 0) return `${years} ${years === 1 ? "ano" : "anos"}`;
      return `${years} ${years === 1 ? "ano" : "anos"} e ${rem} ${rem === 1 ? "mês" : "meses"}`;
    }
    return `${dog.ageMonths} ${dog.ageMonths === 1 ? "mês" : "meses"}`;
  }
  return "";
}

function formatDogSexForContract(sex?: DogRecord["sex"]): string {
  if (sex === "male") return "Macho";
  if (sex === "female") return "Fêmea";
  return "";
}

const PAYMENT_LABELS: Record<ContractPaymentMethod, string> = {
  "": "Deixar em branco",
  cash: "À vista",
  installments: "Parcelado",
};

const IMAGE_CONSENT_LABELS: Record<ContractImageConsent, string> = {
  "": "Deixar em branco (cliente escolhe ao assinar)",
  yes: "SIM — Autorizado",
  no: "NÃO — Não autorizado",
};

function draftFromContract(
  initialContract?: ContractRecord | null
): ContractDraftInput {
  if (!initialContract) return emptyDraft();
  return {
    tutorId: initialContract.tutorId ?? null,
    dogId: initialContract.dogId ?? null,
    contractorName: initialContract.contractorName,
    contractorDocument: initialContract.contractorDocument,
    contractorAddress: initialContract.contractorAddress,
    contractorContact: initialContract.contractorContact,
    clientName: initialContract.clientName,
    clientCpf: initialContract.clientCpf,
    clientAddress: initialContract.clientAddress,
    clientContact: initialContract.clientContact,
    dogName: initialContract.dogName,
    dogBreed: initialContract.dogBreed,
    dogAge: initialContract.dogAge,
    dogSex: initialContract.dogSex,
    dogHealth: initialContract.dogHealth,
    sessionsCount: initialContract.sessionsCount,
    startDate: initialContract.startDate,
    totalValue: initialContract.totalValue,
    paymentMethod: initialContract.paymentMethod,
    installmentsCount: initialContract.installmentsCount,
    installmentValue: initialContract.installmentValue,
    imageUsageAuthorized: initialContract.imageUsageAuthorized,
    cityAndDate: initialContract.cityAndDate,
  };
}

export function ContractFormDialog({
  open,
  onOpenChange,
  orgId,
  initialContract,
  onSaved,
}: ContractFormDialogProps) {
  const [form, setForm] = useState<ContractDraftInput>(() =>
    draftFromContract(initialContract)
  );
  const [tutors, setTutors] = useState<TutorRecord[]>([]);
  const [dogs, setDogs] = useState<DogRecord[]>([]);
  const [showContractor, setShowContractor] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !orgId) return;
    let active = true;
    fetchTutorsPage({ orgId, pageSize: 100 })
      .then((res) => {
        if (active) setTutors(res.items);
      })
      .catch(() => {
        if (active) setTutors([]);
      });
    return () => {
      active = false;
    };
  }, [open, orgId]);

  useEffect(() => {
    if (!open || !orgId || !form.tutorId) return;
    let active = true;
    fetchDogsByTutor({ orgId, tutorId: form.tutorId })
      .then((list) => {
        if (active) setDogs(list);
      })
      .catch(() => {
        if (active) setDogs([]);
      });
    return () => {
      active = false;
    };
  }, [open, orgId, form.tutorId]);

  const visibleDogs = form.tutorId ? dogs : [];
  const selectedTutor = tutors.find((t) => t.id === form.tutorId) ?? null;
  const selectedDog = visibleDogs.find((d) => d.id === form.dogId) ?? null;

  const handleSelectTutor = (value: string | null) => {
    if (!value || value === "__none__") {
      setForm((prev) => ({ ...prev, tutorId: null, dogId: null }));
      return;
    }
    const tutor = tutors.find((t) => t.id === value);
    if (!tutor) return;

    const fullAddress = [tutor.address, tutor.city, tutor.state]
      .filter(Boolean)
      .join(", ");
    const contact = [tutor.phone || tutor.whatsapp, tutor.email]
      .filter(Boolean)
      .join(" · ");

    setForm((prev) => ({
      ...prev,
      tutorId: tutor.id,
      dogId: null,
      clientName: tutor.name || prev.clientName,
      clientCpf: tutor.documentNumber || prev.clientCpf,
      clientAddress: fullAddress || prev.clientAddress,
      clientContact: contact || prev.clientContact,
    }));
  };

  const handleSelectDog = (value: string | null) => {
    if (!value || value === "__none__") {
      setForm((prev) => ({ ...prev, dogId: null }));
      return;
    }
    const dog = dogs.find((d) => d.id === value);
    if (!dog) return;

    const healthParts = [dog.allergies, dog.medications, dog.medicalNotes]
      .filter(Boolean)
      .join("; ");

    setForm((prev) => ({
      ...prev,
      dogId: dog.id,
      dogName: dog.name || prev.dogName,
      dogBreed: dog.breed || prev.dogBreed,
      dogAge: formatDogAgeForContract(dog) || prev.dogAge,
      dogSex: formatDogSexForContract(dog.sex) || prev.dogSex,
      dogHealth: healthParts || prev.dogHealth,
    }));
  };

  const handleClearVariables = () => {
    setForm((prev) => ({
      ...emptyDraft(),
      contractorName: prev.contractorName,
      contractorDocument: prev.contractorDocument,
      contractorAddress: prev.contractorAddress,
      contractorContact: prev.contractorContact,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    try {
      const saved = initialContract
        ? await updateContractViaServer(initialContract.id, form)
        : await createContractViaServer(form);
      onSaved(saved);
      onOpenChange(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Erro ao salvar contrato."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {initialContract ? "Editar contrato" : "Novo contrato de adestramento"}
          </DialogTitle>
          <DialogDescription>
            Todos os campos variáveis podem ficar em branco (para preenchimento posterior ou impressão) ou serem preenchidos agora.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Vínculo opcional com tutor/cão */}
          <div className="rounded-xl border border-border/80 bg-muted/35 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-wide text-primary uppercase">
                Vincular a um cliente cadastrado (opcional)
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearVariables}
                className="h-7 px-2 text-xs text-muted-foreground"
              >
                <Eraser className="mr-1 size-3.5" />
                Deixar tudo em branco
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Se você vincular um tutor, o contrato aparecerá automaticamente na área dele para assinatura digital pelo celular.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-1.5">
                <Label>Tutor</Label>
                <Select
                  value={form.tutorId ?? "__none__"}
                  onValueChange={handleSelectTutor}
                >
                  <SelectTrigger className="w-full min-w-0">
                    <SelectValue className="truncate">
                      {selectedTutor
                        ? selectedTutor.name
                        : "Nenhum (preencher manual / em branco)"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">
                      Nenhum (preencher manual / em branco)
                    </SelectItem>
                    {tutors.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-0 space-y-1.5">
                <Label>Cão</Label>
                <Select
                  value={form.dogId ?? "__none__"}
                  onValueChange={handleSelectDog}
                  disabled={!form.tutorId}
                >
                  <SelectTrigger className="w-full min-w-0">
                    <SelectValue className="truncate">
                      {selectedDog
                        ? selectedDog.name
                        : form.tutorId
                          ? "Selecionar cão (opcional)"
                          : "Escolha um tutor primeiro"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Nenhum (manual / em branco)</SelectItem>
                    {visibleDogs.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Dados do Contratante */}
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-wide text-primary uppercase">
              Dados do Contratante (deixe vazio se quiser em branco)
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="contract-client-name">Nome completo</Label>
                <Input
                  id="contract-client-name"
                  placeholder="Deixe vazio para linha em branco"
                  value={form.clientName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, clientName: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contract-client-cpf">CPF</Label>
                <Input
                  id="contract-client-cpf"
                  placeholder="000.000.000-00"
                  value={form.clientCpf}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, clientCpf: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="contract-client-address">Endereço</Label>
                <Input
                  id="contract-client-address"
                  placeholder="Rua, número, bairro, cidade"
                  value={form.clientAddress}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, clientAddress: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="contract-client-contact">Telefone / E-mail</Label>
                <Input
                  id="contract-client-contact"
                  placeholder="(81) 99999-9999 · email@exemplo.com"
                  value={form.clientContact}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, clientContact: e.target.value }))
                  }
                />
              </div>
            </div>
          </div>

          {/* Identificação do Animal */}
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-wide text-primary uppercase">
              Cláusula 1ª — Identificação do Animal
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="contract-dog-name">Nome do cão</Label>
                <Input
                  id="contract-dog-name"
                  placeholder="Ex.: Thor"
                  value={form.dogName}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, dogName: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contract-dog-breed">Raça</Label>
                <Input
                  id="contract-dog-breed"
                  placeholder="Ex.: Pastor Belga"
                  value={form.dogBreed}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, dogBreed: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contract-dog-age">Idade</Label>
                <Input
                  id="contract-dog-age"
                  placeholder="Ex.: 1 ano"
                  value={form.dogAge}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, dogAge: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contract-dog-sex">Sexo</Label>
                <Input
                  id="contract-dog-sex"
                  placeholder="Ex.: Macho ou Fêmea"
                  value={form.dogSex}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, dogSex: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="contract-dog-health">
                  Condições de saúde declaradas
                </Label>
                <Input
                  id="contract-dog-health"
                  placeholder="Ex.: Saudável"
                  value={form.dogHealth}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, dogHealth: e.target.value }))
                  }
                />
              </div>
            </div>
          </div>

          {/* Prazo, Valor e Pagamento */}
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-wide text-primary uppercase">
              Cláusulas 5ª, 6ª e 9ª — Prazo, Valor e Uso de Imagem
            </p>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="contract-sessions">Nº de sessões</Label>
                <Input
                  id="contract-sessions"
                  placeholder="Ex.: 10"
                  value={form.sessionsCount}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, sessionsCount: e.target.value }))
                  }
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="contract-start-date">Data de início</Label>
                <Input
                  id="contract-start-date"
                  placeholder="Ex.: 20/01/2026"
                  value={form.startDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, startDate: e.target.value }))
                  }
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="contract-total-value">Valor total (R$)</Label>
                <Input
                  id="contract-total-value"
                  placeholder="Ex.: 1.200,00"
                  value={form.totalValue}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, totalValue: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="min-w-0 space-y-1.5">
                <Label>Forma de pagamento</Label>
                <Select
                  value={form.paymentMethod || "__blank__"}
                  onValueChange={(v) =>
                    setForm((p) => ({
                      ...p,
                      paymentMethod:
                        v === "__blank__" || !v
                          ? ""
                          : (v as ContractPaymentMethod),
                    }))
                  }
                >
                  <SelectTrigger className="w-full min-w-0">
                    <SelectValue className="truncate">
                      {PAYMENT_LABELS[form.paymentMethod]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__blank__">Deixar em branco</SelectItem>
                    <SelectItem value="cash">À vista</SelectItem>
                    <SelectItem value="installments">Parcelado</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="contract-installments-count">
                  Nº de parcelas
                </Label>
                <Input
                  id="contract-installments-count"
                  placeholder="Ex.: 3"
                  disabled={form.paymentMethod !== "installments"}
                  value={form.installmentsCount}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      installmentsCount: e.target.value,
                    }))
                  }
                />
              </div>

              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="contract-installment-value">
                  Valor da parcela (R$)
                </Label>
                <Input
                  id="contract-installment-value"
                  placeholder="Ex.: 400,00"
                  disabled={form.paymentMethod !== "installments"}
                  value={form.installmentValue}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      installmentValue: e.target.value,
                    }))
                  }
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="min-w-0 space-y-1.5">
                <Label>Cláusula 9ª — Uso de imagem</Label>
                <Select
                  value={form.imageUsageAuthorized || "__blank__"}
                  onValueChange={(v) =>
                    setForm((p) => ({
                      ...p,
                      imageUsageAuthorized:
                        v === "__blank__" || !v
                          ? ""
                          : (v as ContractImageConsent),
                    }))
                  }
                >
                  <SelectTrigger className="w-full min-w-0">
                    <SelectValue className="truncate">
                      {IMAGE_CONSENT_LABELS[form.imageUsageAuthorized]}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__blank__">
                      Deixar em branco (cliente escolhe ao assinar)
                    </SelectItem>
                    <SelectItem value="yes">SIM — Autorizado</SelectItem>
                    <SelectItem value="no">NÃO — Não autorizado</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="contract-city-date">
                  Local e data (automático na data de emissão)
                </Label>
                <Input
                  id="contract-city-date"
                  value={form.cityAndDate}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, cityAndDate: e.target.value }))
                  }
                />
              </div>
            </div>
          </div>

          {/* Dados do Contratado (colapsável) */}
          <div className="rounded-xl border border-border/70 p-3">
            <button
              type="button"
              onClick={() => setShowContractor((v) => !v)}
              className="flex w-full items-center justify-between text-left text-xs font-semibold tracking-wide text-muted-foreground uppercase hover:text-foreground"
            >
              <span>Dados do Contratado (pré-preenchidos)</span>
              {showContractor ? (
                <ChevronUp className="size-4" />
              ) : (
                <ChevronDown className="size-4" />
              )}
            </button>

            {showContractor ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="contractor-name">Nome</Label>
                  <Input
                    id="contractor-name"
                    value={form.contractorName}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, contractorName: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contractor-doc">CPF/CNPJ</Label>
                  <Input
                    id="contractor-doc"
                    value={form.contractorDocument}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        contractorDocument: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="contractor-address">Endereço</Label>
                  <Input
                    id="contractor-address"
                    value={form.contractorAddress}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        contractorAddress: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="contractor-contact">Telefone / E-mail</Label>
                  <Input
                    id="contractor-contact"
                    value={form.contractorContact}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        contractorContact: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
            ) : null}
          </div>

          {errorMessage ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {errorMessage}
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Salvando...
                </>
              ) : initialContract ? (
                "Salvar alterações"
              ) : (
                "Criar contrato"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
