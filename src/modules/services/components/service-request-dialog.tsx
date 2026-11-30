"use client";

import * as React from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { serviceAssignmentSchema } from "@/lib/validators/tasks-services";
import { createServiceAssignment } from "@/modules/services/services-catalog-service";
import type { DogRecord, TutorRecord } from "@/types/crm";
import type { ServiceRecord } from "@/types/tasks-services";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface ServiceRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "admin" | "tutor";
  orgId: string;
  actorUid: string;
  service: ServiceRecord | null;
  fixedTutorId?: string;
  tutors: TutorRecord[];
  dogs: DogRecord[];
  onCreated: () => void;
}

function ServiceRequestBody({
  onOpenChange,
  mode,
  orgId,
  actorUid,
  service,
  fixedTutorId,
  tutors,
  dogs,
  onCreated,
}: Omit<ServiceRequestDialogProps, "open"> & { service: ServiceRecord }) {
  const isAdmin = mode === "admin";
  const [tutorId, setTutorId] = React.useState(
    () => fixedTutorId ?? tutors[0]?.id ?? ""
  );
  const [dogId, setDogId] = React.useState<string>(() => {
    const firstDog = dogs.find(
      (d) => (!fixedTutorId || d.tutorId === fixedTutorId) && d.status === "active"
    );
    return firstDog?.id ?? "";
  });
  const [notes, setNotes] = React.useState("");
  const [staffNotes, setStaffNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const tutorDogs = React.useMemo(
    () => dogs.filter((d) => d.tutorId === tutorId && d.status !== "archived"),
    [dogs, tutorId]
  );

  const resolvedDogId =
    dogId && tutorDogs.some((d) => d.id === dogId)
      ? dogId
      : tutorDogs[0]?.id ?? "";

  function handleTutorChange(nextTutorId: string) {
    setTutorId(nextTutorId);
    const match = dogs.find(
      (d) => d.tutorId === nextTutorId && d.status !== "archived"
    );
    setDogId(match?.id ?? "");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = serviceAssignmentSchema.safeParse({
      serviceId: service.id,
      tutorId,
      dogId: resolvedDogId || "",
      notes,
      staffNotes: isAdmin ? staffNotes : "",
      status: isAdmin ? "approved" : "requested",
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os dados informados.");
      return;
    }

    setSaving(true);
    try {
      await createServiceAssignment({
        orgId,
        actorUid,
        service,
        isTutorRequest: !isAdmin,
        data: parsed.data,
      });
      onCreated();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível registrar a solicitação."
      );
    } finally {
      setSaving(false);
    }
  }

  const selectedTutorName =
    tutors.find((t) => t.id === tutorId)?.name ?? "Selecione o tutor";
  const selectedDogName =
    tutorDogs.find((d) => d.id === resolvedDogId)?.name ??
    "Geral (todos / sem cão específico)";

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {isAdmin && (
        <div className="space-y-1.5">
          <Label htmlFor="svc-req-tutor" className="text-xs">
            Tutor *
          </Label>
          <Select
            value={tutorId}
            onValueChange={(next) => {
              if (next) handleTutorChange(next);
            }}
          >
            <SelectTrigger id="svc-req-tutor" className="h-11 rounded-xl">
              <SelectValue>{selectedTutorName}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {tutors.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="svc-req-dog" className="text-xs">
          Cão (opcional)
        </Label>
        <Select
          value={resolvedDogId || "none"}
          onValueChange={(next) => {
            if (next) setDogId(next === "none" ? "" : next);
          }}
        >
          <SelectTrigger id="svc-req-dog" className="h-11 rounded-xl">
            <SelectValue>{selectedDogName}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Geral (sem cão específico)</SelectItem>
            {tutorDogs.map((d) => (
              <SelectItem key={d.id} value={d.id}>
                {d.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="svc-req-notes" className="text-xs">
          {isAdmin ? "Orientações iniciais" : "Objetivo / disponibilidade desejada"}
        </Label>
        <Textarea
          id="svc-req-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Descreva sua necessidade, bairro ou horário de preferência..."
          rows={3}
          className="rounded-xl"
        />
      </div>

      {isAdmin && (
        <div className="space-y-1.5">
          <Label htmlFor="svc-req-staff" className="text-xs">
            Observações do adestrador
          </Label>
          <Textarea
            id="svc-req-staff"
            value={staffNotes}
            onChange={(e) => setStaffNotes(e.target.value)}
            placeholder="Notas operacionais ou combinados com o cliente..."
            rows={2}
            className="rounded-xl"
          />
        </div>
      )}

      <DialogFooter className="gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={saving}
          className="h-10 rounded-xl"
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={saving || !tutorId} className="h-10 rounded-xl">
          {saving && <Loader2 className="size-4 animate-spin" />}
          <span>
            {saving
              ? "Enviando..."
              : isAdmin
              ? "Vincular serviço"
              : "Enviar solicitação"}
          </span>
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ServiceRequestDialog({
  open,
  onOpenChange,
  mode,
  orgId,
  actorUid,
  service,
  fixedTutorId,
  tutors,
  dogs,
  onCreated,
}: ServiceRequestDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {mode === "admin"
              ? `Vincular · ${service?.name ?? "Serviço"}`
              : `Solicitar · ${service?.name ?? "Serviço"}`}
          </DialogTitle>
          <DialogDescription>
            {mode === "admin"
              ? "Atribua este serviço diretamente ao tutor e cão."
              : "Envie uma solicitação ao adestrador sem compromisso financeiro automático."}
          </DialogDescription>
        </DialogHeader>
        {open && service && (
          <ServiceRequestBody
            key={`${service.id}-${fixedTutorId ?? ""}`}
            onOpenChange={onOpenChange}
            mode={mode}
            orgId={orgId}
            actorUid={actorUid}
            service={service}
            fixedTutorId={fixedTutorId}
            tutors={tutors}
            dogs={dogs}
            onCreated={onCreated}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
