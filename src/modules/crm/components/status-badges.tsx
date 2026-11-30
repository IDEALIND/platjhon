import { Badge } from "@/components/ui/badge";
import type {
  DogSex,
  DogSize,
  DogStatus,
  HealthRecordType,
  TutorStatus,
} from "@/types/crm";

export function TutorStatusBadge({ status }: { status: TutorStatus }) {
  switch (status) {
    case "active":
      return (
        <Badge className="rounded-full bg-sage-soft text-primary border border-primary/20">
          Ativo
        </Badge>
      );
    case "invited":
      return (
        <Badge variant="secondary" className="rounded-full bg-secondary text-secondary-foreground">
          Aguardando acesso
        </Badge>
      );
    case "inactive":
      return (
        <Badge variant="outline" className="rounded-full text-muted-foreground">
          Inativo
        </Badge>
      );
    case "archived":
      return (
        <Badge variant="outline" className="rounded-full border-border text-muted-foreground/80">
          Arquivado
        </Badge>
      );
  }
}

export function DogStatusBadge({ status }: { status: DogStatus }) {
  switch (status) {
    case "active":
      return (
        <Badge className="rounded-full bg-sage-soft text-primary border border-primary/20">
          Em treinamento
        </Badge>
      );
    case "paused":
      return (
        <Badge variant="secondary" className="rounded-full">
          Pausado
        </Badge>
      );
    case "completed":
      return (
        <Badge className="rounded-full bg-primary text-primary-foreground">
          Concluído
        </Badge>
      );
    case "archived":
      return (
        <Badge variant="outline" className="rounded-full text-muted-foreground">
          Arquivado
        </Badge>
      );
  }
}

export function getDogSexLabel(sex?: DogSex | null): string {
  switch (sex) {
    case "male":
      return "Macho";
    case "female":
      return "Fêmea";
    default:
      return "Não informado";
  }
}

export function getDogSizeLabel(size?: DogSize | null): string {
  switch (size) {
    case "small":
      return "Pequeno";
    case "medium":
      return "Médio";
    case "large":
      return "Grande";
    case "giant":
      return "Gigante";
    default:
      return "Não informado";
  }
}

export function getHealthRecordTypeLabel(type: HealthRecordType): string {
  switch (type) {
    case "vaccine":
      return "Vacina";
    case "deworming":
      return "Vermífugo";
    case "allergy":
      return "Alergia";
    case "medication":
      return "Medicação";
    case "vet_note":
      return "Orientação veterinária";
    case "incident":
      return "Ocorrência";
    default:
      return "Outro";
  }
}
