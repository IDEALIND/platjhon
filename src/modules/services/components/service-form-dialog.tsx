"use client";

import * as React from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { serviceFormSchema } from "@/lib/validators/tasks-services";
import { saveService } from "@/modules/services/services-catalog-service";
import type { ServiceModality, ServiceRecord } from "@/types/tasks-services";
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

const MODALITY_LABELS: Record<ServiceModality, string> = {
  in_person: "Presencial",
  online: "Online",
  hybrid: "Presencial / Online (Híbrido)",
};

interface ServiceFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  actorUid: string;
  service?: ServiceRecord | null;
  onSaved: () => void;
}

function ServiceFormBody({
  onOpenChange,
  orgId,
  actorUid,
  service,
  onSaved,
}: Omit<ServiceFormDialogProps, "open">) {
  const [name, setName] = React.useState(() => service?.name ?? "");
  const [description, setDescription] = React.useState(
    () => service?.description ?? ""
  );
  const [modality, setModality] = React.useState<ServiceModality>(
    () => service?.modality ?? "in_person"
  );
  const [durationMinutes, setDurationMinutes] = React.useState(() =>
    service?.durationMinutes ? String(service.durationMinutes) : "60"
  );
  const [referencePriceBrl, setReferencePriceBrl] = React.useState(() =>
    service?.priceCents != null
      ? (service.priceCents / 100).toFixed(2).replace(".", ",")
      : ""
  );
  const [allowTutorRequest, setAllowTutorRequest] = React.useState(
    () => service?.allowTutorRequest ?? true
  );

  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = serviceFormSchema.safeParse({
      name,
      description,
      modality,
      durationMinutes,
      referencePriceBrl,
      allowTutorRequest,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os campos do serviço.");
      return;
    }

    setSaving(true);
    try {
      await saveService({
        orgId,
        actorUid,
        existing: service,
        data: parsed.data,
      });
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível salvar o serviço."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle className="size-4" />
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="svc-name" className="text-xs">
          Nome do serviço *
        </Label>
        <Input
          id="svc-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ex.: Consultoria Comportamental Presencial"
          className="h-11 rounded-xl"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="svc-mod" className="text-xs">
            Modalidade *
          </Label>
          <Select
            value={modality}
            onValueChange={(next) => {
              if (
                next === "in_person" ||
                next === "online" ||
                next === "hybrid"
              ) {
                setModality(next);
              }
            }}
          >
            <SelectTrigger id="svc-mod" className="h-11 rounded-xl">
              <SelectValue>{MODALITY_LABELS[modality]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="in_person">Presencial</SelectItem>
              <SelectItem value="online">Online</SelectItem>
              <SelectItem value="hybrid">Presencial / Online (Híbrido)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="svc-dur" className="text-xs">
            Duração estimada (minutos) *
          </Label>
          <Input
            id="svc-dur"
            inputMode="numeric"
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(e.target.value)}
            placeholder="60"
            className="h-11 rounded-xl"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="svc-desc" className="text-xs">
          Descrição e orientações prévias
        </Label>
        <Textarea
          id="svc-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Explique o foco do atendimento, quem deve participar e preparativos..."
          rows={3}
          className="rounded-xl"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="svc-price" className="text-xs">
          Valor de referência informativo (R$ opcional — sem cobrança online nesta v1)
        </Label>
        <Input
          id="svc-price"
          inputMode="decimal"
          value={referencePriceBrl}
          onChange={(e) => setReferencePriceBrl(e.target.value)}
          placeholder="Ex.: 220,00"
          className="h-11 rounded-xl"
        />
      </div>

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-muted/25 p-3.5 text-xs">
        <div>
          <p className="font-medium text-foreground">Liberar solicitação pelo tutor</p>
          <p className="text-[11px] text-muted-foreground">
            Exibe este serviço no portal do tutor para solicitação direta.
          </p>
        </div>
        <Switch checked={allowTutorRequest} onCheckedChange={setAllowTutorRequest} />
      </div>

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
        <Button type="submit" disabled={saving} className="h-10 rounded-xl">
          {saving && <Loader2 className="size-4 animate-spin" />}
          <span>{saving ? "Salvando..." : service ? "Salvar serviço" : "Cadastrar serviço"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ServiceFormDialog({
  open,
  onOpenChange,
  orgId,
  actorUid,
  service,
  onSaved,
}: ServiceFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">
            {service ? `Editar · ${service.name}` : "Novo Serviço"}
          </DialogTitle>
          <DialogDescription>
            Cadastre modalidades presenciais, online ou híbridas para vincular a tutores e agendamentos.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <ServiceFormBody
            key={service?.id ?? "new-service"}
            onOpenChange={onOpenChange}
            orgId={orgId}
            actorUid={actorUid}
            service={service}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
