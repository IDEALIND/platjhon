"use client";

import * as React from "react";
import { AlertCircle, HeartPulse, Loader2 } from "lucide-react";
import {
  dogHealthRecordSchema,
  type DogHealthRecordFormValues,
} from "@/lib/validators/crm";
import { createDogHealthRecord } from "@/modules/crm/crm-service";
import type { HealthRecordType } from "@/types/crm";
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

interface DogHealthRecordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  tutorId: string;
  dogId: string;
  actorUid: string;
  onCreated: () => void;
}

const INITIAL_VALUES: DogHealthRecordFormValues = {
  recordType: "vet_note",
  title: "",
  description: "",
  veterinarian: "",
  clinicName: "",
  administeredAt: "",
  nextDueAt: "",
};

function DogHealthRecordBody({
  onOpenChange,
  orgId,
  tutorId,
  dogId,
  actorUid,
  onCreated,
}: Omit<DogHealthRecordDialogProps, "open">) {
  const [values, setValues] = React.useState<DogHealthRecordFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = React.useState<
    Partial<Record<keyof DogHealthRecordFormValues, string>>
  >({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const parsed = dogHealthRecordSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof DogHealthRecordFormValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof DogHealthRecordFormValues;
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSaving(true);

    try {
      await createDogHealthRecord({
        orgId,
        tutorId,
        dogId,
        actorUid,
        data: parsed.data,
      });
      onCreated();
      onOpenChange(false);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Não foi possível salvar o registro de saúde."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="space-y-1.5">
        <Label className="text-xs font-medium">Tipo de registro</Label>
        <Select
          value={values.recordType}
          onValueChange={(next) => {
            if (next) setValues((p) => ({ ...p, recordType: next as HealthRecordType }));
          }}
        >
          <SelectTrigger className="w-full h-11 rounded-xl">
            <SelectValue>
              {({
                vaccine: "Vacina",
                deworming: "Vermífugo",
                allergy: "Alergia",
                medication: "Medicação",
                vet_note: "Orientação veterinária",
                incident: "Ocorrência",
                other: "Outro",
              } as Record<HealthRecordType, string>)[values.recordType]}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="vaccine">Vacina</SelectItem>
            <SelectItem value="deworming">Vermífugo</SelectItem>
            <SelectItem value="allergy">Alergia</SelectItem>
            <SelectItem value="medication">Medicação</SelectItem>
            <SelectItem value="vet_note">Orientação veterinária</SelectItem>
            <SelectItem value="incident">Ocorrência</SelectItem>
            <SelectItem value="other">Outro</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="hr-title" className="text-xs font-medium">
          Título *
        </Label>
        <Input
          id="hr-title"
          disabled={saving}
          value={values.title}
          onChange={(e) => setValues((p) => ({ ...p, title: e.target.value }))}
          placeholder="Ex.: Vacina V10 ou Restrição de impacto articular"
          className="h-11 rounded-xl"
        />
        {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="hr-admin" className="text-xs font-medium">
            Data do registro
          </Label>
          <Input
            id="hr-admin"
            type="date"
            disabled={saving}
            value={values.administeredAt ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, administeredAt: e.target.value }))}
            className="h-11 rounded-xl"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="hr-due" className="text-xs font-medium">
            Próximo vencimento / reforço
          </Label>
          <Input
            id="hr-due"
            type="date"
            disabled={saving}
            value={values.nextDueAt ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, nextDueAt: e.target.value }))}
            className="h-11 rounded-xl"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="hr-vet" className="text-xs font-medium">
            Veterinário
          </Label>
          <Input
            id="hr-vet"
            disabled={saving}
            value={values.veterinarian ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, veterinarian: e.target.value }))}
            placeholder="Nome do profissional"
            className="h-11 rounded-xl"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="hr-clinic" className="text-xs font-medium">
            Clínica
          </Label>
          <Input
            id="hr-clinic"
            disabled={saving}
            value={values.clinicName ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, clinicName: e.target.value }))}
            placeholder="Nome da clínica"
            className="h-11 rounded-xl"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="hr-desc" className="text-xs font-medium">
          Detalhes
        </Label>
        <Textarea
          id="hr-desc"
          rows={3}
          disabled={saving}
          value={values.description ?? ""}
          onChange={(e) => setValues((p) => ({ ...p, description: e.target.value }))}
          placeholder="Dosagem, orientações especiais para treinos..."
          className="rounded-xl"
        />
      </div>

      {submitError && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{submitError}</AlertDescription>
        </Alert>
      )}

      <DialogFooter>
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
          ) : (
            "Registrar saúde"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function DogHealthRecordDialog({
  open,
  onOpenChange,
  orgId,
  tutorId,
  dogId,
  actorUid,
  onCreated,
}: DogHealthRecordDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg bg-card p-5 sm:p-6">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HeartPulse className="size-4.5 text-primary" />
            <span>Novo registro de saúde</span>
          </DialogTitle>
          <DialogDescription>
            Adicione vacinas, medicações, alergias ou orientações veterinárias ao prontuário.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <DogHealthRecordBody
            key={dogId}
            onOpenChange={onOpenChange}
            orgId={orgId}
            tutorId={tutorId}
            dogId={dogId}
            actorUid={actorUid}
            onCreated={onCreated}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
