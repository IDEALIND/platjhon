import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import {
  jsonRouteError,
  requireBearerCaller,
  ServerActionError,
} from "@/lib/server/auth-guard";

const TUTOR_SCOPED_COLLECTIONS = [
  "dogs",
  "dogHealthRecords",
  "appointments",
  "trainingPlans",
  "planExercises",
  "exerciseCompletions",
  "taskAssignments",
  "taskSubmissions",
  "evaluations",
  "videoSubmissions",
  "trainerReviews",
  "serviceAssignments",
  "contracts",
] as const;

async function deleteDocRefsInBatches(
  db: FirebaseFirestore.Firestore,
  refs: FirebaseFirestore.DocumentReference[]
): Promise<number> {
  if (refs.length === 0) return 0;
  let deleted = 0;
  const CHUNK_SIZE = 400;
  for (let i = 0; i < refs.length; i += CHUNK_SIZE) {
    const chunk = refs.slice(i, i + CHUNK_SIZE);
    const batch = db.batch();
    for (const ref of chunk) {
      batch.delete(ref);
    }
    await batch.commit();
    deleted += chunk.length;
  }
  return deleted;
}

export async function POST(request: NextRequest) {
  try {
    const caller = await requireBearerCaller(request);
    if (!caller.orgId || !caller.role) {
      throw new ServerActionError(403, "Sessão sem organização ativa.");
    }
    if (caller.role !== "owner" && caller.role !== "trainer") {
      throw new ServerActionError(
        403,
        "Apenas administrador ou adestrador podem excluir clientes."
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      tutorId?: unknown;
    };
    const tutorId =
      typeof body.tutorId === "string" ? body.tutorId.trim() : "";
    if (!tutorId || tutorId.length > 128) {
      throw new ServerActionError(400, "Identificador do cliente inválido.");
    }

    const db = getAdminDb();
    const tutorRef = db.collection("tutors").doc(tutorId);
    const tutorSnap = await tutorRef.get();

    if (!tutorSnap.exists) {
      throw new ServerActionError(404, "Cliente não encontrado.");
    }

    const tutorData = tutorSnap.data() ?? {};
    if (tutorData.organizationId !== caller.orgId) {
      throw new ServerActionError(
        403,
        "Você não tem permissão para excluir este cliente."
      );
    }

    const linkedUserId =
      typeof tutorData.userId === "string" && tutorData.userId.trim()
        ? tutorData.userId.trim()
        : null;

    // 1. Coletar documentos relacionados ao tutor dentro da organização
    const refsToDelete: FirebaseFirestore.DocumentReference[] = [];
    const appointmentIds: string[] = [];

    for (const colName of TUTOR_SCOPED_COLLECTIONS) {
      try {
        const snap = await db
          .collection(colName)
          .where("organizationId", "==", caller.orgId)
          .where("tutorId", "==", tutorId)
          .limit(500)
          .get();

        for (const docSnap of snap.docs) {
          refsToDelete.push(docSnap.ref);
          if (colName === "appointments") {
            appointmentIds.push(docSnap.id);
          }
        }
      } catch {
        // Ignora coleção que não possua documentos ou índice composto específico
      }
    }

    // Remover travas de horário (slotLocks) vinculadas aos agendamentos removidos
    if (appointmentIds.length > 0) {
      for (let i = 0; i < appointmentIds.length; i += 25) {
        const slice = appointmentIds.slice(i, i + 25);
        try {
          const locksSnap = await db
            .collection("slotLocks")
            .where("organizationId", "==", caller.orgId)
            .where("appointmentId", "in", slice)
            .get();
          for (const lockDoc of locksSnap.docs) {
            refsToDelete.push(lockDoc.ref);
          }
        } catch {
          // Segue sem bloquear exclusão do cliente
        }
      }
    }

    // 2. Remover conta de login do tutor (se existir e não for admin/staff)
    if (linkedUserId && linkedUserId !== caller.uid) {
      let safeToDeleteUser = true;
      try {
        const memberSnap = await db
          .collection("organizationMembers")
          .where("organizationId", "==", caller.orgId)
          .where("userId", "==", linkedUserId)
          .get();

        for (const mDoc of memberSnap.docs) {
          const role = mDoc.get("role");
          if (role === "owner" || role === "trainer") {
            safeToDeleteUser = false;
          } else {
            refsToDelete.push(mDoc.ref);
          }
        }
      } catch {
        // Continua limpeza
      }

      if (safeToDeleteUser) {
        refsToDelete.push(db.collection("profiles").doc(linkedUserId));
        refsToDelete.push(db.collection("users").doc(linkedUserId));
        try {
          await getAdminAuth().deleteUser(linkedUserId);
        } catch (authErr) {
          const code =
            typeof authErr === "object" && authErr !== null && "code" in authErr
              ? String((authErr as { code?: unknown }).code)
              : "";
          if (code !== "auth/user-not-found") {
            throw authErr;
          }
        }
      }
    }

    // 3. Remover o documento principal do cliente
    refsToDelete.push(tutorRef);
    const deletedCount = await deleteDocRefsInBatches(db, refsToDelete);

    return NextResponse.json(
      { ok: true, tutorId, deletedRecords: deletedCount },
      { status: 200 }
    );
  } catch (err) {
    return jsonRouteError(err);
  }
}
