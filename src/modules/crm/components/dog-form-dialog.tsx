"use client";

import * as React from "react";
import { AlertCircle, Camera, Dog as DogIcon, Loader2, Upload } from "lucide-react";
import { dogFormSchema, type DogFormValues } from "@/lib/validators/crm";
import { toInputDateValue } from "@/lib/utils/formatters";
import {
  createDog,
  updateDog,
  validateDogPhotoFile,
} from "@/modules/crm/crm-service";
import type {
  DogRecord,
  DogSex,
  DogSize,
  DogStatus,
  TutorRecord,
} from "@/types/crm";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

interface DogFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  actorUid: string;
  tutors: TutorRecord[];
  defaultTutorId?: string;
  dog?: DogRecord | null;
  onSaved: (dogId: string) => void;
}

function getInitialValues(
  dog?: DogRecord | null,
  defaultTutorId?: string,
  tutors: TutorRecord[] = []
): DogFormValues {
  return {
    tutorId: dog?.tutorId ?? defaultTutorId ?? tutors[0]?.id ?? "",
    name: dog?.name ?? "",
    breed: dog?.breed ?? "",
    sex: dog?.sex ?? "unknown",
    size: dog?.size ?? "medium",
    birthDate: toInputDateValue(dog?.birthDate),
    ageYears:
      dog?.ageMonths != null
        ? String(Number((dog.ageMonths / 12).toFixed(1))).replace(/\.0$/, "")
        : "",
    weightKg: dog?.weightKg != null ? String(dog.weightKg) : "",
    neutered: Boolean(dog?.neutered),
    temperament: dog?.temperament ?? "",
    behaviorHistory: dog?.behaviorHistory ?? "",
    fearsText: (dog?.fears ?? []).join(", "),
    triggersText: (dog?.triggers ?? []).join(", "),
    difficultiesText: (dog?.difficulties ?? []).join(", "),
    behaviorGoalsText: (dog?.behaviorGoals ?? []).join(", "),
    allergies: dog?.allergies ?? "",
    medications: dog?.medications ?? "",
    medicalNotes: dog?.medicalNotes ?? "",
    observations: dog?.observations ?? "",
    status: dog?.status ?? "active",
  };
}

function DogFormBody({
  onOpenChange,
  orgId,
  actorUid,
  tutors,
  defaultTutorId,
  dog,
  onSaved,
}: Omit<DogFormDialogProps, "open">) {
  const [values, setValues] = React.useState<DogFormValues>(() =>
    getInitialValues(dog, defaultTutorId, tutors)
  );
  const [photoFile, setPhotoFile] = React.useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = React.useState<string | null>(
    dog?.photoUrl ?? null
  );
  const [errors, setErrors] = React.useState<Partial<Record<keyof DogFormValues, string>>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    return () => {
      if (photoPreviewUrl && photoPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const validationError = validateDogPhotoFile(file);
    if (validationError) {
      setSubmitError(validationError);
      return;
    }

    setSubmitError(null);
    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const parsed = dogFormSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof DogFormValues, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof DogFormValues;
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSaving(true);

    try {
      if (dog) {
        await updateDog({
          orgId,
          tutorId: dog.tutorId,
          dogId: dog.id,
          data: parsed.data,
          photoFile,
        });
        onSaved(dog.id);
      } else {
        const newId = await createDog({
          orgId,
          actorUid,
          data: parsed.data,
          photoFile,
        });
        onSaved(newId);
      }
      onOpenChange(false);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Não foi possível salvar os dados do cão."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-4 items-start rounded-xl border border-border bg-muted/25 p-3.5">
        <div className="flex items-center gap-3.5">
          <div className="size-20 rounded-2xl border border-border bg-card overflow-hidden flex items-center justify-center shrink-0">
            {photoPreviewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photoPreviewUrl}
                alt="Prévia da foto do cão"
                className="size-full object-cover"
              />
            ) : (
              <DogIcon className="size-8 text-muted-foreground/60" />
            )}
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-foreground">Foto do animal (opcional)</p>
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-muted transition-colors">
                <Upload className="size-3.5" />
                <span>Galeria</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={saving}
                  onChange={handleFileChange}
                />
              </label>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-muted transition-colors">
                <Camera className="size-3.5" />
                <span>Câmera</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  className="sr-only"
                  disabled={saving}
                  onChange={handleFileChange}
                />
              </label>
            </div>
            <p className="text-[11px] text-muted-foreground">JPEG, PNG ou WebP · até 10 MB</p>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label className="text-xs font-medium">Tutor responsável *</Label>
          <Select
            value={values.tutorId}
            disabled={Boolean(dog) || saving}
            onValueChange={(next) => {
              if (next) setValues((p) => ({ ...p, tutorId: next }));
            }}
          >
            <SelectTrigger className="w-full h-11 rounded-xl">
              <SelectValue>
                {tutors.find((t) => t.id === values.tutorId)?.name ?? "Selecione um tutor"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {tutors.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.tutorId && <p className="text-xs text-destructive">{errors.tutorId}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dog-name" className="text-xs font-medium">
            Nome do cão *
          </Label>
          <Input
            id="dog-name"
            disabled={saving}
            value={values.name}
            onChange={(e) => setValues((p) => ({ ...p, name: e.target.value }))}
            placeholder="Ex.: Thor"
            className="h-11 rounded-xl"
          />
          {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dog-breed" className="text-xs font-medium">
            Raça
          </Label>
          <Input
            id="dog-breed"
            disabled={saving}
            value={values.breed ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, breed: e.target.value }))}
            placeholder="Ex.: Border Collie ou SRD"
            className="h-11 rounded-xl"
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-medium">Sexo</Label>
          <Select
            value={values.sex}
            onValueChange={(next) => {
              if (next) setValues((p) => ({ ...p, sex: next as DogSex }));
            }}
          >
            <SelectTrigger className="w-full h-11 rounded-xl">
              <SelectValue>
                {values.sex === "male"
                  ? "Macho"
                  : values.sex === "female"
                    ? "Fêmea"
                    : "Não informado"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="male">Macho</SelectItem>
              <SelectItem value="female">Fêmea</SelectItem>
              <SelectItem value="unknown">Não informado</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-medium">Porte</Label>
          <Select
            value={values.size}
            onValueChange={(next) => {
              if (next) setValues((p) => ({ ...p, size: next as DogSize }));
            }}
          >
            <SelectTrigger className="w-full h-11 rounded-xl">
              <SelectValue>
                {values.size === "small"
                  ? "Pequeno"
                  : values.size === "medium"
                    ? "Médio"
                    : values.size === "large"
                      ? "Grande"
                      : "Gigante"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="small">Pequeno</SelectItem>
              <SelectItem value="medium">Médio</SelectItem>
              <SelectItem value="large">Grande</SelectItem>
              <SelectItem value="giant">Gigante</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dog-age" className="text-xs font-medium">
            Idade aproximada (anos)
          </Label>
          <Input
            id="dog-age"
            inputMode="decimal"
            disabled={saving}
            value={values.ageYears ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, ageYears: e.target.value }))}
            placeholder="Ex.: 2 ou 1,5"
            className="h-11 rounded-xl"
          />
          {errors.ageYears && <p className="text-xs text-destructive">{errors.ageYears}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dog-birth" className="text-xs font-medium">
            Data de nascimento (opcional)
          </Label>
          <Input
            id="dog-birth"
            type="date"
            disabled={saving}
            value={values.birthDate ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, birthDate: e.target.value }))}
            className="h-11 rounded-xl"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dog-weight" className="text-xs font-medium">
            Peso (kg)
          </Label>
          <Input
            id="dog-weight"
            inputMode="decimal"
            disabled={saving}
            value={values.weightKg ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, weightKg: e.target.value }))}
            placeholder="Ex.: 18.5"
            className="h-11 rounded-xl"
          />
          {errors.weightKg && <p className="text-xs text-destructive">{errors.weightKg}</p>}
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-medium">Status do treinamento</Label>
          <Select
            value={values.status}
            onValueChange={(next) => {
              if (next) setValues((p) => ({ ...p, status: next as DogStatus }));
            }}
          >
            <SelectTrigger className="w-full h-11 rounded-xl">
              <SelectValue>
                {values.status === "active"
                  ? "Em treinamento"
                  : values.status === "paused"
                    ? "Pausado"
                    : values.status === "completed"
                      ? "Concluído"
                      : "Arquivado"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Em treinamento</SelectItem>
              <SelectItem value="paused">Pausado</SelectItem>
              <SelectItem value="completed">Concluído</SelectItem>
              <SelectItem value="archived">Arquivado</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="sm:col-span-2 flex items-center justify-between rounded-xl border border-border bg-background/60 px-3.5 py-2.5">
          <div>
            <p className="text-xs font-medium text-foreground">Animal castrado</p>
            <p className="text-[11px] text-muted-foreground">
              Informação relevante para avaliação de reatividade e socialização.
            </p>
          </div>
          <Switch
            checked={values.neutered}
            onCheckedChange={(checked) => setValues((p) => ({ ...p, neutered: checked }))}
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="dog-temperament" className="text-xs font-medium">
            Perfil e temperamento
          </Label>
          <Input
            id="dog-temperament"
            disabled={saving}
            value={values.temperament ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, temperament: e.target.value }))}
            placeholder="Ex.: Agitado no portão, sociável com pessoas, inseguro na guia"
            className="h-11 rounded-xl"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="dog-behavior-history" className="text-xs font-medium">
            Histórico comportamental
          </Label>
          <Textarea
            id="dog-behavior-history"
            rows={3}
            disabled={saving}
            value={values.behaviorHistory ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, behaviorHistory: e.target.value }))}
            placeholder="Rotina atual, adestramentos anteriores, convivência com família e outros animais..."
            className="rounded-xl"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dog-fears" className="text-xs font-medium">
            Medos (separe por vírgula)
          </Label>
          <Textarea
            id="dog-fears"
            rows={2}
            disabled={saving}
            value={values.fearsText ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, fearsText: e.target.value }))}
            placeholder="Fogos, trovão, secador, escadas"
            className="rounded-xl"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dog-triggers" className="text-xs font-medium">
            Gatilhos (separe por vírgula)
          </Label>
          <Textarea
            id="dog-triggers"
            rows={2}
            disabled={saving}
            value={values.triggersText ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, triggersText: e.target.value }))}
            placeholder="Motos, cães na guia, campainha, bicicletas"
            className="rounded-xl"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dog-difficulties" className="text-xs font-medium">
            Dificuldades atuais (separe por vírgula)
          </Label>
          <Textarea
            id="dog-difficulties"
            rows={2}
            disabled={saving}
            value={values.difficultiesText ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, difficultiesText: e.target.value }))}
            placeholder="Puxar a guia, pular em visitas, ansiedade de separação"
            className="rounded-xl"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dog-goals" className="text-xs font-medium">
            Objetivos do treinamento (separe por vírgula)
          </Label>
          <Textarea
            id="dog-goals"
            rows={2}
            disabled={saving}
            value={values.behaviorGoalsText ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, behaviorGoalsText: e.target.value }))}
            placeholder="Passeio sem puxar, comandos básicos, foco sob distração"
            className="rounded-xl"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dog-allergies" className="text-xs font-medium">
            Alergias informadas
          </Label>
          <Input
            id="dog-allergies"
            disabled={saving}
            value={values.allergies ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, allergies: e.target.value }))}
            placeholder="Ex.: Frango, picada de inseto"
            className="h-11 rounded-xl"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dog-meds" className="text-xs font-medium">
            Medicações em uso
          </Label>
          <Input
            id="dog-meds"
            disabled={saving}
            value={values.medications ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, medications: e.target.value }))}
            placeholder="Ex.: Uso contínuo / nenhum"
            className="h-11 rounded-xl"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="dog-medical-notes" className="text-xs font-medium">
            Histórico de saúde informado
          </Label>
          <Textarea
            id="dog-medical-notes"
            rows={2}
            disabled={saving}
            value={values.medicalNotes ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, medicalNotes: e.target.value }))}
            placeholder="Vacinação, restrições ortopédicas ou recomendações do veterinário..."
            className="rounded-xl"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="dog-observations" className="text-xs font-medium">
            Observações gerais
          </Label>
          <Textarea
            id="dog-observations"
            rows={2}
            disabled={saving}
            value={values.observations ?? ""}
            onChange={(e) => setValues((p) => ({ ...p, observations: e.target.value }))}
            placeholder="Notas complementares do adestrador..."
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
          ) : dog ? (
            "Salvar alterações"
          ) : (
            "Cadastrar cão"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function DogFormDialog({
  open,
  onOpenChange,
  orgId,
  actorUid,
  tutors,
  defaultTutorId,
  dog,
  onSaved,
}: DogFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90dvh] overflow-y-auto bg-card p-5 sm:p-6">
        <DialogHeader>
          <DialogTitle>{dog ? `Editar ${dog.name}` : "Cadastrar novo cão"}</DialogTitle>
          <DialogDescription>
            Informe características físicas, histórico de saúde e pontos comportamentais para compor o
            prontuário digital.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <DogFormBody
            key={dog?.id ?? `new-dog-${defaultTutorId ?? ""}`}
            onOpenChange={onOpenChange}
            orgId={orgId}
            actorUid={actorUid}
            tutors={tutors}
            defaultTutorId={defaultTutorId}
            dog={dog}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
