"use client";

import * as React from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { tutorFormSchema, type TutorFormValues } from "@/lib/validators/crm";
import { formatCpf, formatPhoneBr } from "@/lib/utils/formatters";
import { createTutor, updateTutor } from "@/modules/crm/crm-service";
import type { TutorRecord, TutorStatus } from "@/types/crm";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Textarea } from "@/components/ui/textarea";

interface TutorFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  actorUid: string;
  tutor?: TutorRecord | null;
  onSaved: (tutorId: string) => void;
}

function getInitialValues(tutor?: TutorRecord | null): TutorFormValues {
  return {
    name: tutor?.name ?? "",
    email: tutor?.email ?? "",
    phone: tutor?.phone ?? "",
    whatsapp: tutor?.whatsapp ?? "",
    documentNumber: tutor?.documentNumber ?? "",
    address: tutor?.address ?? "",
    city: tutor?.city ?? "",
    state: tutor?.state ?? "",
    zipCode: tutor?.zipCode ?? "",
    emergencyContact: tutor?.emergencyContact ?? "",
    notes: tutor?.notes ?? "",
    status: tutor?.status ?? "active",
  };
}

function TutorFormBody({
  onOpenChange,
  orgId,
  actorUid,
  tutor,
  onSaved,
}: Omit<TutorFormDialogProps, "open">) {
  const [values, setValues] = React.useState<TutorFormValues>(() => getInitialValues(tutor));
  const [errors, setErrors] = React.useState<Partial<Record<keyof TutorFormValues, string>>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const parsed = tutorFormSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof TutorFormValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof TutorFormValues;
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSaving(true);

    try {
      if (tutor) {
        await updateTutor({ tutorId: tutor.id, data: parsed.data });
        onSaved(tutor.id);
      } else {
        const newId = await createTutor({ orgId, actorUid, data: parsed.data });
        onSaved(newId);
      }
      onOpenChange(false);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Não foi possível salvar os dados do tutor."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="tutor-name" className="text-xs font-medium">
            Nome completo *
          </Label>
          <Input
            id="tutor-name"
            disabled={saving}
            value={values.name}
            onChange={(e) => setValues((p) => ({ ...p, name: e.target.value }))}
            placeholder="Ex.: Mariana Albuquerque"
            className="h-11 rounded-xl"
          />
          {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="tutor-email" className="text-xs font-medium">
            E-mail
          </Label>
          <Input
            id="tutor-email"
            type="email"
            disabled={saving}
            value={values.email ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, email: e.target.value }))}
            placeholder="tutor@exemplo.com"
            className="h-11 rounded-xl"
          />
          {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="tutor-cpf" className="text-xs font-medium">
            CPF (opcional)
          </Label>
          <Input
            id="tutor-cpf"
            disabled={saving}
            value={values.documentNumber ?? ""}
            onChange={(e) =>
              setValues((p) => ({ ...p, documentNumber: formatCpf(e.target.value) }))
            }
            placeholder="000.000.000-00"
            className="h-11 rounded-xl"
          />
          {errors.documentNumber && (
            <p className="text-xs text-destructive">{errors.documentNumber}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="tutor-whatsapp" className="text-xs font-medium">
            WhatsApp
          </Label>
          <Input
            id="tutor-whatsapp"
            disabled={saving}
            value={values.whatsapp ?? ""}
            onChange={(e) =>
              setValues((p) => ({ ...p, whatsapp: formatPhoneBr(e.target.value) }))
            }
            placeholder="(81) 99999-9999"
            className="h-11 rounded-xl"
          />
          {errors.whatsapp && <p className="text-xs text-destructive">{errors.whatsapp}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="tutor-phone" className="text-xs font-medium">
            Telefone secundário
          </Label>
          <Input
            id="tutor-phone"
            disabled={saving}
            value={values.phone ?? ""}
            onChange={(e) =>
              setValues((p) => ({ ...p, phone: formatPhoneBr(e.target.value) }))
            }
            placeholder="(81) 3333-3333"
            className="h-11 rounded-xl"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="tutor-address" className="text-xs font-medium">
            Endereço
          </Label>
          <Input
            id="tutor-address"
            disabled={saving}
            value={values.address ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, address: e.target.value }))}
            placeholder="Rua, número, complemento e bairro"
            className="h-11 rounded-xl"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="tutor-city" className="text-xs font-medium">
            Cidade
          </Label>
          <Input
            id="tutor-city"
            disabled={saving}
            value={values.city ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, city: e.target.value }))}
            placeholder="Recife"
            className="h-11 rounded-xl"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1.5">
            <Label htmlFor="tutor-state" className="text-xs font-medium">
              UF
            </Label>
            <Input
              id="tutor-state"
              disabled={saving}
              value={values.state ?? ""}
              onChange={(e) =>
                setValues((p) => ({ ...p, state: e.target.value.toUpperCase().slice(0, 2) }))
              }
              placeholder="PE"
              className="h-11 rounded-xl"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tutor-zip" className="text-xs font-medium">
              CEP
            </Label>
            <Input
              id="tutor-zip"
              disabled={saving}
              value={values.zipCode ?? ""}
              onChange={(e) => setValues((p) => ({ ...p, zipCode: e.target.value }))}
              placeholder="50000-000"
              className="h-11 rounded-xl"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="tutor-emergency" className="text-xs font-medium">
            Contato de emergência
          </Label>
          <Input
            id="tutor-emergency"
            disabled={saving}
            value={values.emergencyContact ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, emergencyContact: e.target.value }))}
            placeholder="Nome e telefone"
            className="h-11 rounded-xl"
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-medium">Status</Label>
          <Select
            value={values.status}
            onValueChange={(next) => {
              if (next) setValues((p) => ({ ...p, status: next as TutorStatus }));
            }}
          >
            <SelectTrigger className="w-full h-11 rounded-xl">
              <SelectValue>
                {({
                  active: "Ativo",
                  invited: "Aguardando acesso",
                  inactive: "Inativo",
                  archived: "Arquivado",
                } as Record<TutorStatus, string>)[values.status]}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Ativo</SelectItem>
              <SelectItem value="invited">Aguardando acesso</SelectItem>
              <SelectItem value="inactive">Inativo</SelectItem>
              <SelectItem value="archived">Arquivado</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="tutor-notes" className="text-xs font-medium">
            Observações internas
          </Label>
          <Textarea
            id="tutor-notes"
            disabled={saving}
            rows={3}
            value={values.notes ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, notes: e.target.value }))}
            placeholder="Preferências de horário, histórico de atendimento, rotina da família..."
            className="rounded-xl"
          />
        </div>
      </div>

      {submitError && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{submitError}</AlertDescription>
        </Alert>
      )}

      <DialogFooter className="pt-2">
        <Button
          type="button"
          variant="outline"
          disabled={saving}
          onClick={() => onOpenChange(false)}
          className="h-10 rounded-xl"
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={saving} className="h-10 px-5 rounded-xl">
          {saving ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Salvando...</span>
            </>
          ) : tutor ? (
            "Salvar alterações"
          ) : (
            "Cadastrar tutor"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function TutorFormDialog({
  open,
  onOpenChange,
  orgId,
  actorUid,
  tutor,
  onSaved,
}: TutorFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90dvh] overflow-y-auto bg-card p-5 sm:p-6">
        <DialogHeader>
          <DialogTitle>{tutor ? "Editar tutor" : "Cadastrar novo tutor"}</DialogTitle>
          <DialogDescription>
            Preencha os dados cadastrais. Após salvar, você poderá vincular cães e criar o acesso
            individual do cliente.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <TutorFormBody
            key={tutor?.id ?? "new-tutor"}
            onOpenChange={onOpenChange}
            orgId={orgId}
            actorUid={actorUid}
            tutor={tutor}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
