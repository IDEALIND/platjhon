import { NextResponse, type NextRequest } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  jsonRouteError,
  requireBearerCaller,
  ServerActionError,
} from "@/lib/server/auth-guard";
import {
  formatContractCityAndDate,
  type ContractRecord,
} from "@/types/contracts";

function strField(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === "string") return value;
  return new Date().toISOString();
}

function mapDocToContract(
  id: string,
  data: FirebaseFirestore.DocumentData
): ContractRecord {
  return {
    id,
    organizationId: String(data.organizationId ?? ""),
    tutorId: (data.tutorId as string | null) ?? null,
    dogId: (data.dogId as string | null) ?? null,
    contractorName: String(data.contractorName ?? ""),
    contractorDocument: String(data.contractorDocument ?? ""),
    contractorAddress: String(data.contractorAddress ?? ""),
    contractorContact: String(data.contractorContact ?? ""),
    clientName: String(data.clientName ?? ""),
    clientCpf: String(data.clientCpf ?? ""),
    clientAddress: String(data.clientAddress ?? ""),
    clientContact: String(data.clientContact ?? ""),
    dogName: String(data.dogName ?? ""),
    dogBreed: String(data.dogBreed ?? ""),
    dogAge: String(data.dogAge ?? ""),
    dogSex: String(data.dogSex ?? ""),
    dogHealth: String(data.dogHealth ?? ""),
    sessionsCount: String(data.sessionsCount ?? ""),
    startDate: String(data.startDate ?? ""),
    totalValue: String(data.totalValue ?? ""),
    paymentMethod:
      data.paymentMethod === "cash" || data.paymentMethod === "installments"
        ? data.paymentMethod
        : "",
    installmentsCount: String(data.installmentsCount ?? ""),
    installmentValue: String(data.installmentValue ?? ""),
    imageUsageAuthorized:
      data.imageUsageAuthorized === "yes" || data.imageUsageAuthorized === "no"
        ? data.imageUsageAuthorized
        : "",
    cityAndDate: String(data.cityAndDate ?? ""),
    status: data.status === "signed" ? "signed" : "pending_signature",
    clientSignatureDataUrl: (data.clientSignatureDataUrl as string | null) ?? null,
    clientSignedName: (data.clientSignedName as string | null) ?? null,
    clientSignedCpf: (data.clientSignedCpf as string | null) ?? null,
    signedAtIso: data.signedAt ? toIso(data.signedAt) : null,
    createdByUid: String(data.createdByUid ?? ""),
    createdAtIso: toIso(data.createdAt),
    updatedAtIso: toIso(data.updatedAt),
  };
}

export async function GET(request: NextRequest) {
  try {
    const caller = await requireBearerCaller(request);
    if (!caller.orgId || !caller.role) {
      throw new ServerActionError(403, "Sessão sem organização ativa.");
    }

    const db = getAdminDb();
    const isStaff = caller.role === "owner" || caller.role === "trainer";

    let queryRef: FirebaseFirestore.Query = db
      .collection("contracts")
      .where("organizationId", "==", caller.orgId);

    if (!isStaff) {
      if (!caller.tutorId) {
        return NextResponse.json({ items: [] }, { status: 200 });
      }
      queryRef = queryRef.where("tutorId", "==", caller.tutorId);
    }

    const snap = await queryRef.limit(100).get();
    const items = snap.docs
      .map((d) => mapDocToContract(d.id, d.data()))
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));

    return NextResponse.json({ items }, { status: 200 });
  } catch (err) {
    return jsonRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const caller = await requireBearerCaller(request);
    if (!caller.orgId || !caller.role) {
      throw new ServerActionError(403, "Sessão sem organização ativa.");
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const action = String(body.action ?? "create");
    const db = getAdminDb();
    const isStaff = caller.role === "owner" || caller.role === "trainer";

    if (action === "create" || action === "update") {
      if (!isStaff) {
        throw new ServerActionError(
          403,
          "Apenas administrador ou adestrador podem criar ou editar contratos."
        );
      }

      const payload = {
        organizationId: caller.orgId,
        tutorId: strField(body.tutorId, 128) || null,
        dogId: strField(body.dogId, 128) || null,
        contractorName: strField(body.contractorName, 160),
        contractorDocument: strField(body.contractorDocument, 40),
        contractorAddress: strField(body.contractorAddress, 260),
        contractorContact: strField(body.contractorContact, 180),
        clientName: strField(body.clientName, 160),
        clientCpf: strField(body.clientCpf, 40),
        clientAddress: strField(body.clientAddress, 260),
        clientContact: strField(body.clientContact, 180),
        dogName: strField(body.dogName, 120),
        dogBreed: strField(body.dogBreed, 120),
        dogAge: strField(body.dogAge, 60),
        dogSex: strField(body.dogSex, 40),
        dogHealth: strField(body.dogHealth, 200),
        sessionsCount: strField(body.sessionsCount, 30),
        startDate: strField(body.startDate, 40),
        totalValue: strField(body.totalValue, 40),
        paymentMethod:
          body.paymentMethod === "cash" || body.paymentMethod === "installments"
            ? body.paymentMethod
            : "",
        installmentsCount: strField(body.installmentsCount, 20),
        installmentValue: strField(body.installmentValue, 40),
        imageUsageAuthorized:
          body.imageUsageAuthorized === "yes" || body.imageUsageAuthorized === "no"
            ? body.imageUsageAuthorized
            : "",
        cityAndDate:
          strField(body.cityAndDate, 140) || formatContractCityAndDate(),
      };

      const now = FieldValue.serverTimestamp();

      if (action === "update") {
        const contractId = strField(body.contractId, 128);
        if (!contractId) {
          throw new ServerActionError(400, "contractId obrigatório.");
        }
        const ref = db.collection("contracts").doc(contractId);
        const snap = await ref.get();
        if (!snap.exists || snap.get("organizationId") !== caller.orgId) {
          throw new ServerActionError(404, "Contrato não encontrado.");
        }
        if (snap.get("status") === "signed") {
          throw new ServerActionError(
            400,
            "Contratos já assinados não podem ser alterados."
          );
        }
        await ref.update({ ...payload, updatedAt: now });
        const updated = await ref.get();
        return NextResponse.json(
          { contract: mapDocToContract(updated.id, updated.data()!) },
          { status: 200 }
        );
      }

      const ref = db.collection("contracts").doc();
      await ref.set({
        ...payload,
        status: "pending_signature",
        clientSignatureDataUrl: null,
        clientSignedName: null,
        clientSignedCpf: null,
        signedAt: null,
        createdByUid: caller.uid,
        createdAt: now,
        updatedAt: now,
      });

      const created = await ref.get();
      return NextResponse.json(
        { contract: mapDocToContract(created.id, created.data()!) },
        { status: 200 }
      );
    }

    if (action === "sign") {
      const contractId = strField(body.contractId, 128);
      if (!contractId) {
        throw new ServerActionError(400, "contractId obrigatório.");
      }

      const ref = db.collection("contracts").doc(contractId);
      const snap = await ref.get();
      if (!snap.exists || snap.get("organizationId") !== caller.orgId) {
        throw new ServerActionError(404, "Contrato não encontrado.");
      }
      if (!isStaff && (!caller.tutorId || snap.get("tutorId") !== caller.tutorId)) {
        throw new ServerActionError(403, "Permissão negada para assinar este contrato.");
      }
      if (snap.get("status") === "signed") {
        throw new ServerActionError(400, "Este contrato já foi assinado.");
      }

      const signedName = strField(body.clientSignedName, 160);
      const signedCpf = strField(body.clientSignedCpf, 40);
      const signatureDataUrl =
        typeof body.clientSignatureDataUrl === "string" &&
        body.clientSignatureDataUrl.startsWith("data:image/png;base64,") &&
        body.clientSignatureDataUrl.length < 350_000
          ? body.clientSignatureDataUrl
          : null;

      if (!signedName) {
        throw new ServerActionError(400, "Informe o nome completo para assinar.");
      }

      const patch: Record<string, unknown> = {
        status: "signed",
        clientSignedName: signedName,
        clientSignedCpf: signedCpf || snap.get("clientCpf") || "",
        clientSignatureDataUrl: signatureDataUrl,
        signedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };

      if (!snap.get("clientName")) patch.clientName = signedName;
      if (!snap.get("clientCpf") && signedCpf) patch.clientCpf = signedCpf;
      if (body.imageUsageAuthorized === "yes" || body.imageUsageAuthorized === "no") {
        patch.imageUsageAuthorized = body.imageUsageAuthorized;
      }

      await ref.update(patch);
      const updated = await ref.get();
      return NextResponse.json(
        { contract: mapDocToContract(updated.id, updated.data()!) },
        { status: 200 }
      );
    }

    if (action === "delete") {
      if (!isStaff) {
        throw new ServerActionError(403, "Permissão negada.");
      }
      const contractId = strField(body.contractId, 128);
      if (!contractId) {
        throw new ServerActionError(400, "contractId obrigatório.");
      }
      const ref = db.collection("contracts").doc(contractId);
      const snap = await ref.get();
      if (!snap.exists || snap.get("organizationId") !== caller.orgId) {
        throw new ServerActionError(404, "Contrato não encontrado.");
      }
      await ref.delete();
      return NextResponse.json({ ok: true }, { status: 200 });
    }

    throw new ServerActionError(400, "Ação inválida.");
  } catch (err) {
    return jsonRouteError(err);
  }
}
