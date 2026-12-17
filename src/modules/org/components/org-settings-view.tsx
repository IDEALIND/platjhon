"use client";

import * as React from "react";
import {
  Building2,
  CheckCircle2,
  ImagePlus,
  Loader2,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { ChangePasswordCard } from "@/components/auth/change-password-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { formatDateTimeRecife } from "@/lib/utils/formatters";
import {
  inviteTrainerSchema,
  organizationSettingsSchema,
} from "@/lib/validators/org";
import { NotificationPreferencesCard } from "@/modules/notifications/components/notification-preferences-card";
import {
  fetchOrganization,
  fetchOrganizationMembersWithProfiles,
  inviteTrainerMember,
  updateOrganizationSettings,
  uploadOrganizationLogo,
} from "@/modules/org/org-service";
import type { OrganizationMemberRecord, OrganizationRecord } from "@/types/org";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

export function OrgSettingsView() {
  const { user, claims } = useAuth();
  const orgId = claims.orgId;
  const isOwner = claims.role === "owner";

  const [refreshTick, setRefreshTick] = React.useState(0);
  const [resolvedKey, setResolvedKey] = React.useState<string | null>(null);
  const [org, setOrg] = React.useState<OrganizationRecord | null>(null);
  const [members, setMembers] = React.useState<OrganizationMemberRecord[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  // Campos de marca/organização
  const [name, setName] = React.useState("");
  const [tradeName, setTradeName] = React.useState("");
  const [tagline, setTagline] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [whatsapp, setWhatsapp] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [city, setCity] = React.useState("");
  const [stateUf, setStateUf] = React.useState("");
  const [zipCode, setZipCode] = React.useState("");
  const [timezone, setTimezone] = React.useState("America/Recife");
  const [primaryColor, setPrimaryColor] = React.useState("#1B3B2B");
  const [secondaryColor, setSecondaryColor] = React.useState("#C9BFA9");
  const [logoUrl, setLogoUrl] = React.useState<string | null>(null);
  const [logoPath, setLogoPath] = React.useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = React.useState(false);

  // Agenda e automações
  const [slotDurationMinutes, setSlotDurationMinutes] = React.useState(60);
  const [bufferMinutes, setBufferMinutes] = React.useState(15);
  const [maxAdvanceDays, setMaxAdvanceDays] = React.useState(30);
  const [minNoticeHours, setMinNoticeHours] = React.useState(4);
  const [allowTutorRequest, setAllowTutorRequest] = React.useState(true);
  const [autoConfirm, setAutoConfirm] = React.useState(false);
  const [emailReminders, setEmailReminders] = React.useState(true);
  const [pushReminders, setPushReminders] = React.useState(true);
  const [reminderHoursBefore, setReminderHoursBefore] = React.useState(24);

  const [savingOrg, setSavingOrg] = React.useState(false);
  const [orgSavedMessage, setOrgSavedMessage] = React.useState<string | null>(null);

  // Convite de adestrador
  const [trainerName, setTrainerName] = React.useState("");
  const [trainerEmail, setTrainerEmail] = React.useState("");
  const [trainerPassword, setTrainerPassword] = React.useState("");
  const [invitingTrainer, setInvitingTrainer] = React.useState(false);
  const [inviteMessage, setInviteMessage] = React.useState<string | null>(null);

  const queryKey = orgId ? `${orgId}:${refreshTick}` : null;
  const loading = Boolean(queryKey) && resolvedKey !== queryKey;

  React.useEffect(() => {
    if (!queryKey || !orgId) return;
    let active = true;

    Promise.all([
      fetchOrganization(orgId),
      fetchOrganizationMembersWithProfiles(orgId),
    ])
      .then(([orgData, memberList]) => {
        if (!active) return;
        setOrg(orgData);
        setMembers(memberList);
        if (orgData) {
          setName(orgData.name ?? "");
          setTradeName(orgData.tradeName ?? "");
          setTagline(orgData.tagline ?? "");
          setDescription(orgData.description ?? "");
          setEmail(orgData.email ?? "");
          setPhone(orgData.phone ?? "");
          setWhatsapp(orgData.whatsapp ?? "");
          setAddress(orgData.address ?? "");
          setCity(orgData.city ?? "");
          setStateUf(orgData.state ?? "");
          setZipCode(orgData.zipCode ?? "");
          setTimezone(orgData.timezone ?? "America/Recife");
          setPrimaryColor(orgData.primaryColor ?? "#1B3B2B");
          setSecondaryColor(orgData.secondaryColor ?? "#C9BFA9");
          setLogoUrl(orgData.logoUrl ?? null);
          setLogoPath(orgData.logoPath ?? null);
          setSlotDurationMinutes(orgData.bookingSettings?.slotDurationMinutes ?? 60);
          setBufferMinutes(orgData.bookingSettings?.bufferMinutes ?? 15);
          setMaxAdvanceDays(orgData.bookingSettings?.maxAdvanceDays ?? 30);
          setMinNoticeHours(orgData.bookingSettings?.minNoticeHours ?? 4);
          setAllowTutorRequest(orgData.bookingSettings?.allowTutorRequest ?? true);
          setAutoConfirm(orgData.bookingSettings?.autoConfirm ?? false);
          setEmailReminders(orgData.notificationSettings?.emailReminders ?? true);
          setPushReminders(orgData.notificationSettings?.pushReminders ?? true);
          setReminderHoursBefore(orgData.notificationSettings?.reminderHoursBefore ?? 24);
        }
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar as configurações da organização."
        );
      })
      .finally(() => {
        if (active) setResolvedKey(queryKey);
      });

    return () => {
      active = false;
    };
  }, [queryKey, orgId]);

  async function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !orgId || !isOwner) return;

    setUploadingLogo(true);
    setError(null);
    setOrgSavedMessage(null);
    try {
      const uploaded = await uploadOrganizationLogo({ orgId, file });
      setLogoUrl(uploaded.logoUrl);
      setLogoPath(uploaded.logoPath);
      setOrgSavedMessage(
        "Logomarca enviada. Clique em 'Salvar configurações' para aplicar em todo o sistema."
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao enviar imagem da logomarca."
      );
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleSaveOrganization(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!orgId || !isOwner) return;

    setError(null);
    setOrgSavedMessage(null);

    const parsed = organizationSettingsSchema.safeParse({
      name,
      tradeName,
      tagline,
      description,
      email,
      phone,
      whatsapp,
      address,
      city,
      state: stateUf,
      zipCode,
      timezone,
      primaryColor,
      secondaryColor,
      slotDurationMinutes: Number(slotDurationMinutes),
      bufferMinutes: Number(bufferMinutes),
      maxAdvanceDays: Number(maxAdvanceDays),
      minNoticeHours: Number(minNoticeHours),
      allowTutorRequest,
      autoConfirm,
      emailReminders,
      pushReminders,
      reminderHoursBefore: Number(reminderHoursBefore),
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Dados organizacionais inválidos.");
      return;
    }

    setSavingOrg(true);
    try {
      await updateOrganizationSettings({
        orgId,
        values: parsed.data,
        logoUrl,
        logoPath,
      });
      setOrgSavedMessage("Identidade, logomarca e preferências salvas com sucesso.");
      setRefreshTick((n) => n + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível salvar a organização."
      );
    } finally {
      setSavingOrg(false);
    }
  }

  async function handleInviteTrainer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isOwner) return;
    setError(null);
    setInviteMessage(null);

    const parsed = inviteTrainerSchema.safeParse({
      displayName: trainerName,
      email: trainerEmail,
      temporaryPassword: trainerPassword,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Dados do profissional inválidos.");
      return;
    }

    setInvitingTrainer(true);
    try {
      await inviteTrainerMember(parsed.data);
      setTrainerName("");
      setTrainerEmail("");
      setTrainerPassword("");
      setInviteMessage(
        "Acesso de adestrador provisionado! O profissional já pode entrar com e-mail e senha."
      );
      setRefreshTick((n) => n + 1);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível adicionar adestrador."
      );
    } finally {
      setInvitingTrainer(false);
    }
  }

  const staffMembers = members.filter((m) => m.role === "owner" || m.role === "trainer");
  const tutorMembers = members.filter((m) => m.role === "tutor");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Configurações e Identidade"
        description="Personalize logomarca white-label, parâmetros de agendamento, equipe multiprofissional e segurança da sua conta."
        breadcrumbs={[
          { label: "Início", href: "/admin" },
          { label: "Configurações" },
        ]}
      />

      {!isOwner && (
        <Alert className="rounded-xl border-border bg-card">
          <ShieldCheck className="size-4 text-primary" />
          <AlertTitle className="text-xs font-semibold">
            Permissão de Adestrador
          </AlertTitle>
          <AlertDescription className="text-xs text-muted-foreground">
            Parâmetros de marca, logomarca e convite de novos profissionais são gerenciados exclusivamente pelo proprietário. Você pode ajustar suas notificações e senha normalmente.
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {orgSavedMessage && (
        <Alert className="rounded-xl border-primary/30 bg-sage-soft/70">
          <CheckCircle2 className="size-4 text-primary" />
          <AlertDescription className="text-xs font-medium text-primary">
            {orgSavedMessage}
          </AlertDescription>
        </Alert>
      )}

      {loading ? (
        <Skeleton className="h-72 rounded-2xl" />
      ) : (
        <Tabs defaultValue="brand" className="space-y-5">
          <div className="overflow-x-auto pb-1">
            <TabsList className="h-10 w-max sm:w-auto">
              <TabsTrigger value="brand" className="text-xs px-3">
                Marca & White-Label
              </TabsTrigger>
              <TabsTrigger value="booking" className="text-xs px-3">
                Agenda & Regras
              </TabsTrigger>
              <TabsTrigger value="team" className="text-xs px-3">
                Equipe ({staffMembers.length})
              </TabsTrigger>
              <TabsTrigger value="security" className="text-xs px-3">
                Notificações & Senha
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="brand">
            <form
              onSubmit={(e) => void handleSaveOrganization(e)}
              className="card-surface rounded-2xl p-5 sm:p-6 space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-border">
                <div className="flex items-center gap-4">
                  <div className="size-16 rounded-2xl border border-border bg-muted/40 overflow-hidden flex items-center justify-center shrink-0">
                    {logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={logoUrl} alt="Logomarca atual" className="size-full object-cover" />
                    ) : (
                      <Building2 className="size-6 text-primary" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      Logomarca oficial da empresa
                    </p>
                    <p className="text-xs text-muted-foreground">
                      PNG, JPG ou WEBP até 5 MB. Exibida no cabeçalho e área do tutor.
                    </p>
                  </div>
                </div>

                {isOwner && (
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-medium hover:bg-muted transition-colors">
                      {uploadingLogo ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="size-3.5 text-primary" />
                      )}
                      <span>{logoUrl ? "Trocar logo" : "Enviar logo"}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={uploadingLogo}
                        onChange={(e) => void handleLogoFileChange(e)}
                        className="sr-only"
                      />
                    </label>
                    {logoUrl && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setLogoUrl(null);
                          setLogoPath(null);
                        }}
                        className="h-9 rounded-xl text-xs text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                        <span>Remover</span>
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Nome oficial *</Label>
                  <Input
                    disabled={!isOwner}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-10 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Nome comercial no topo</Label>
                  <Input
                    disabled={!isOwner}
                    value={tradeName}
                    onChange={(e) => setTradeName(e.target.value)}
                    placeholder="Ex: JHON DOG TRAINER"
                    className="h-10 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Subtítulo / Tagline</Label>
                  <Input
                    disabled={!isOwner}
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder="Adestramento & Comportamento"
                    className="h-10 rounded-xl"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">E-mail comercial</Label>
                  <Input
                    type="email"
                    disabled={!isOwner}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-10 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">WhatsApp</Label>
                  <Input
                    disabled={!isOwner}
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="(81) 99999-9999"
                    className="h-10 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Telefone</Label>
                  <Input
                    disabled={!isOwner}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-10 rounded-xl"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-medium">Endereço da unidade / atendimento</Label>
                  <Input
                    disabled={!isOwner}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="h-10 rounded-xl"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1.5 col-span-2">
                    <Label className="text-xs font-medium">Cidade</Label>
                    <Input
                      disabled={!isOwner}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="h-10 rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">UF</Label>
                    <Input
                      disabled={!isOwner}
                      value={stateUf}
                      onChange={(e) => setStateUf(e.target.value)}
                      maxLength={4}
                      className="h-10 rounded-xl"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2.5 rounded-xl border border-border/80 bg-muted/25 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs font-semibold text-foreground">
                      Cor primária
                    </Label>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground">
                      <input
                        type="color"
                        disabled={!isOwner}
                        value={/^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : "#1B3B2B"}
                        onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                        className="size-5 cursor-pointer rounded border-0 bg-transparent p-0"
                        aria-label="Selecionar cor primária personalizada"
                      />
                      <span>Escolher tom</span>
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { hex: "#1B3B2B", name: "Verde Floresta" },
                      { hex: "#101A12", name: "Verde Militar" },
                      { hex: "#080908", name: "Preto Profundo" },
                      { hex: "#254A38", name: "Verde Musgo" },
                      { hex: "#3B4D3B", name: "Oliva Escuro" },
                      { hex: "#1E3A5F", name: "Azul Marinho" },
                      { hex: "#2C3539", name: "Grafite" },
                      { hex: "#4A2C2A", name: "Marrom Café" },
                    ].map((swatch) => {
                      const active =
                        primaryColor.toUpperCase() === swatch.hex.toUpperCase();
                      return (
                        <button
                          key={swatch.hex}
                          type="button"
                          disabled={!isOwner}
                          title={swatch.name}
                          aria-label={`Cor primária ${swatch.name}`}
                          onClick={() => setPrimaryColor(swatch.hex)}
                          style={{ backgroundColor: swatch.hex }}
                          className={`size-8 rounded-full border-2 transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-60 ${
                            active
                              ? "border-foreground ring-2 ring-primary ring-offset-2"
                              : "border-white/80 shadow-sm"
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5 rounded-xl border border-border/80 bg-muted/25 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs font-semibold text-foreground">
                      Cor secundária
                    </Label>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground">
                      <input
                        type="color"
                        disabled={!isOwner}
                        value={/^#[0-9a-fA-F]{6}$/.test(secondaryColor) ? secondaryColor : "#C6A64B"}
                        onChange={(e) => setSecondaryColor(e.target.value.toUpperCase())}
                        className="size-5 cursor-pointer rounded border-0 bg-transparent p-0"
                        aria-label="Selecionar cor secundária personalizada"
                      />
                      <span>Escolher tom</span>
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { hex: "#C6A64B", name: "Dourado Oliva" },
                      { hex: "#D8BD75", name: "Dourado Claro" },
                      { hex: "#C9BFA9", name: "Bege Areia" },
                      { hex: "#5B7A68", name: "Verde Sálvia" },
                      { hex: "#ECE7DC", name: "Off-White" },
                      { hex: "#8C6D46", name: "Caramelo" },
                      { hex: "#A65D43", name: "Terracota" },
                      { hex: "#64748B", name: "Cinza Ardósia" },
                    ].map((swatch) => {
                      const active =
                        secondaryColor.toUpperCase() === swatch.hex.toUpperCase();
                      return (
                        <button
                          key={swatch.hex}
                          type="button"
                          disabled={!isOwner}
                          title={swatch.name}
                          aria-label={`Cor secundária ${swatch.name}`}
                          onClick={() => setSecondaryColor(swatch.hex)}
                          style={{ backgroundColor: swatch.hex }}
                          className={`size-8 rounded-full border-2 transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-60 ${
                            active
                              ? "border-foreground ring-2 ring-primary ring-offset-2"
                              : "border-white/80 shadow-sm"
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-4 py-3">
                <span className="text-xs font-medium text-muted-foreground">
                  Pré-visualização da paleta escolhida:
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className="inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-sm"
                    style={{
                      backgroundColor: /^#[0-9a-fA-F]{6}$/.test(primaryColor)
                        ? primaryColor
                        : "#1B3B2B",
                    }}
                  >
                    Primária
                  </span>
                  <span
                    className="inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-semibold text-neutral-900 shadow-sm"
                    style={{
                      backgroundColor: /^#[0-9a-fA-F]{6}$/.test(secondaryColor)
                        ? secondaryColor
                        : "#C6A64B",
                    }}
                  >
                    Secundária
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Apresentação da equipe / metodologia</Label>
                <Textarea
                  disabled={!isOwner}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="rounded-xl"
                />
              </div>

              {isOwner && (
                <Button type="submit" disabled={savingOrg} className="h-10 px-5 rounded-xl">
                  {savingOrg ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Salvando...</span>
                    </>
                  ) : (
                    "Salvar configurações"
                  )}
                </Button>
              )}
            </form>
          </TabsContent>

          <TabsContent value="booking">
            <form
              onSubmit={(e) => void handleSaveOrganization(e)}
              className="card-surface rounded-2xl p-5 sm:p-6 space-y-5"
            >
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Duração padrão (min)</Label>
                  <Input
                    type="number"
                    disabled={!isOwner}
                    value={slotDurationMinutes}
                    onChange={(e) => setSlotDurationMinutes(Number(e.target.value))}
                    className="h-10 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Intervalo entre sessões (min)</Label>
                  <Input
                    type="number"
                    disabled={!isOwner}
                    value={bufferMinutes}
                    onChange={(e) => setBufferMinutes(Number(e.target.value))}
                    className="h-10 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Antecedência máxima (dias)</Label>
                  <Input
                    type="number"
                    disabled={!isOwner}
                    value={maxAdvanceDays}
                    onChange={(e) => setMaxAdvanceDays(Number(e.target.value))}
                    className="h-10 rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Aviso mínimo (horas)</Label>
                  <Input
                    type="number"
                    disabled={!isOwner}
                    value={minNoticeHours}
                    onChange={(e) => setMinNoticeHours(Number(e.target.value))}
                    className="h-10 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5">
                  <div>
                    <p className="text-xs font-medium text-foreground">
                      Permitir solicitação de agendamento pelo tutor
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Habilita escolha de horários vagos em /tutor/agendamentos.
                    </p>
                  </div>
                  <Switch
                    checked={allowTutorRequest}
                    disabled={!isOwner}
                    onCheckedChange={(v) => setAllowTutorRequest(Boolean(v))}
                  />
                </div>
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5">
                  <div>
                    <p className="text-xs font-medium text-foreground">
                      Lembretes automáticos por Push / App
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Dispara alertas via Cloud Functions conforme preferências.
                    </p>
                  </div>
                  <Switch
                    checked={pushReminders}
                    disabled={!isOwner}
                    onCheckedChange={(v) => setPushReminders(Boolean(v))}
                  />
                </div>
              </div>

              {isOwner && (
                <Button type="submit" disabled={savingOrg} className="h-10 px-5 rounded-xl">
                  {savingOrg ? "Salvando..." : "Salvar parâmetros da agenda"}
                </Button>
              )}
            </form>
          </TabsContent>

          <TabsContent value="team" className="space-y-5">
            {isOwner && (
              <form
                onSubmit={(e) => void handleInviteTrainer(e)}
                className="card-surface rounded-2xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <UserPlus className="size-4 text-primary" />
                  <h2 className="font-heading text-base font-semibold text-foreground">
                    Adicionar novo adestrador à equipe
                  </h2>
                </div>
                <p className="text-xs text-muted-foreground">
                  O usuário é provisionado com acesso administrativo de Adestrador (<code>trainer</code>), mantendo sua sessão atual conectada.
                </p>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Nome completo</Label>
                    <Input
                      value={trainerName}
                      onChange={(e) => setTrainerName(e.target.value)}
                      placeholder="Ex: Marina Costa"
                      className="h-10 rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">E-mail de acesso</Label>
                    <Input
                      type="email"
                      value={trainerEmail}
                      onChange={(e) => setTrainerEmail(e.target.value)}
                      placeholder="adestrador@empresa.com"
                      className="h-10 rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Senha inicial (mín. 8)</Label>
                    <Input
                      type="password"
                      value={trainerPassword}
                      onChange={(e) => setTrainerPassword(e.target.value)}
                      placeholder="••••••••"
                      className="h-10 rounded-xl"
                    />
                  </div>
                </div>

                {inviteMessage && (
                  <Alert className="rounded-xl border-primary/30 bg-sage-soft/70">
                    <CheckCircle2 className="size-4 text-primary" />
                    <AlertDescription className="text-xs text-primary">
                      {inviteMessage}
                    </AlertDescription>
                  </Alert>
                )}

                <Button type="submit" disabled={invitingTrainer} className="h-10 px-5 rounded-xl">
                  {invitingTrainer ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Provisionando...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="size-4" />
                      <span>Adicionar Adestrador</span>
                    </>
                  )}
                </Button>
              </form>
            )}

            <section className="card-surface rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-heading text-base font-semibold text-foreground">
                    Membros Profissionais ({staffMembers.length})
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {tutorMembers.length} contas de tutores vinculadas nesta organização.
                  </p>
                </div>
                <Users className="size-4 text-sage" />
              </div>

              {staffMembers.length === 0 ? (
                <EmptyState
                  icon={Users}
                  compact
                  title="Nenhum membro encontrado"
                  description="Proprietários e adestradores vinculados aparecem aqui."
                />
              ) : (
                <div className="space-y-2.5">
                  {staffMembers.map((member) => (
                    <div
                      key={member.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-border bg-background/60 p-3.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {member.displayName || member.userId}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {member.email || "Conta corporativa"} · Criado em{" "}
                          {formatDateTimeRecife(member.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge
                          variant={member.role === "owner" ? "default" : "secondary"}
                          className="rounded-full text-[11px]"
                        >
                          {member.role === "owner" ? "Proprietário" : "Adestrador"}
                        </Badge>
                        <Badge variant="outline" className="rounded-full text-[11px]">
                          {member.status === "active" ? "Ativo" : member.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </TabsContent>

          <TabsContent value="security" className="space-y-6">
            <NotificationPreferencesCard
              orgId={orgId}
              userId={user?.uid ?? null}
            />
            <ChangePasswordCard />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
