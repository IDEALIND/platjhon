import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  Timestamp,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { deleteObject, getBytes, ref, uploadBytes } from "firebase/storage";

const PROJECT_ID = "jhon-dog-trainer-rules-test";
const ORG_A = "org-a";
const ORG_B = "org-b";
const OWNER_A_UID = "owner-a-uid";
const TRAINER_A_UID = "trainer-a-uid";
const TUTOR_A1_UID = "tutor-a1-uid";
const TUTOR_A1_ID = "tutor-a1";
const TUTOR_A2_UID = "tutor-a2-uid";
const TUTOR_A2_ID = "tutor-a2";
const OWNER_B_UID = "owner-b-uid";

let testEnv: RulesTestEnvironment;

function parseHostPort(envVar: string | undefined, fallbackHost: string, fallbackPort: number) {
  if (!envVar) return { host: fallbackHost, port: fallbackPort };
  const [host, portStr] = envVar.split(":");
  return { host: host || fallbackHost, port: Number(portStr) || fallbackPort };
}

beforeAll(async () => {
  const firestoreAddr = parseHostPort(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1", 8080);
  const storageAddr = parseHostPort(process.env.FIREBASE_STORAGE_EMULATOR_HOST, "127.0.0.1", 9199);

  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync(path.resolve("firestore.rules"), "utf8"),
      host: firestoreAddr.host,
      port: firestoreAddr.port,
    },
    storage: {
      rules: fs.readFileSync(path.resolve("storage.rules"), "utf8"),
      host: storageAddr.host,
      port: storageAddr.port,
    },
  });
});

afterAll(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

async function seedBaseData() {
  const now = Timestamp.now();
  const futureStart = Timestamp.fromMillis(Date.now() + 86_400_000);
  const futureEnd = Timestamp.fromMillis(Date.now() + 86_400_000 + 3_600_000);

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();

    await setDoc(doc(db, "organizations", ORG_A), {
      name: "Jhon Dog Trainer",
      slug: "jhon-dog-trainer",
      timezone: "America/Recife",
      status: "active",
      plan: "starter",
      ownerUid: OWNER_A_UID,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, "organizations", ORG_B), {
      name: "Outra Organização",
      slug: "outra-org",
      timezone: "America/Recife",
      status: "active",
      plan: "starter",
      ownerUid: OWNER_B_UID,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, "tutors", TUTOR_A1_ID), {
      organizationId: ORG_A,
      userId: TUTOR_A1_UID,
      name: "Tutor A1",
      email: "tutor1@example.com",
      phone: "81999990001",
      status: "active",
      createdByUid: OWNER_A_UID,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, "tutors", TUTOR_A2_ID), {
      organizationId: ORG_A,
      userId: TUTOR_A2_UID,
      name: "Tutor A2",
      email: "tutor2@example.com",
      phone: "81999990002",
      status: "active",
      createdByUid: OWNER_A_UID,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, "dogs", "dog-a1"), {
      organizationId: ORG_A,
      tutorId: TUTOR_A1_ID,
      name: "Thor",
      breed: "Border Collie",
      status: "active",
      createdByUid: OWNER_A_UID,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, "dogs", "dog-a2"), {
      organizationId: ORG_A,
      tutorId: TUTOR_A2_ID,
      name: "Luna",
      breed: "Golden Retriever",
      status: "active",
      createdByUid: OWNER_A_UID,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, "appointments", "appt-completed-a1"), {
      organizationId: ORG_A,
      tutorId: TUTOR_A1_ID,
      dogId: "dog-a1",
      modality: "in_person",
      status: "completed",
      startAt: futureStart,
      endAt: futureEnd,
      createdByUid: OWNER_A_UID,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, "appointments", "appt-pending-a1"), {
      organizationId: ORG_A,
      tutorId: TUTOR_A1_ID,
      dogId: "dog-a1",
      modality: "online",
      status: "pending",
      startAt: futureStart,
      endAt: futureEnd,
      createdByUid: TUTOR_A1_UID,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, "auditLogs", "audit-1"), {
      organizationId: ORG_A,
      actorUid: OWNER_A_UID,
      action: "seed",
      createdAt: now,
    });
  });
}

describe("Firestore Security Rules — JHON DOG TRAINER", () => {
  it("bloqueia leitura e escrita para usuários não autenticados", async () => {
    await seedBaseData();
    const anonDb = testEnv.unauthenticatedContext().firestore();

    await assertFails(getDoc(doc(anonDb, "organizations", ORG_A)));
    await assertFails(getDoc(doc(anonDb, "tutors", TUTOR_A1_ID)));
    await assertFails(getDoc(doc(anonDb, "dogs", "dog-a1")));
    await assertFails(
      setDoc(doc(anonDb, "tutors", "hack"), {
        organizationId: ORG_A,
        name: "Anon",
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it("garante isolamento estrito entre organizações diferentes", async () => {
    await seedBaseData();
    const ownerBDb = testEnv
      .authenticatedContext(OWNER_B_UID, { orgId: ORG_B, role: "owner" })
      .firestore();

    await assertFails(getDoc(doc(ownerBDb, "organizations", ORG_A)));
    await assertFails(getDoc(doc(ownerBDb, "tutors", TUTOR_A1_ID)));
    await assertFails(getDoc(doc(ownerBDb, "dogs", "dog-a1")));
    await assertFails(getDoc(doc(ownerBDb, "auditLogs", "audit-1")));
  });

  it("impede escalonamento de privilégio e escrita em collections restritas ao servidor", async () => {
    await seedBaseData();
    const tutorDb = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .firestore();

    await assertFails(
      setDoc(doc(tutorDb, "organizationMembers", `${ORG_A}_${TUTOR_A1_UID}`), {
        organizationId: ORG_A,
        userId: TUTOR_A1_UID,
        role: "owner",
        status: "active",
      })
    );

    await assertFails(
      setDoc(doc(tutorDb, "auditLogs", "fake-log"), {
        organizationId: ORG_A,
        actorUid: TUTOR_A1_UID,
        action: "tamper",
      })
    );

    await assertFails(
      setDoc(doc(tutorDb, "slotLocks", "lock-1"), {
        organizationId: ORG_A,
      })
    );
  });

  it("permite ao tutor ler apenas seus dados e cães, bloqueando os de outro tutor", async () => {
    await seedBaseData();
    const tutor1Db = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .firestore();

    await assertSucceeds(getDoc(doc(tutor1Db, "tutors", TUTOR_A1_ID)));
    await assertSucceeds(getDoc(doc(tutor1Db, "dogs", "dog-a1")));

    await assertFails(getDoc(doc(tutor1Db, "tutors", TUTOR_A2_ID)));
    await assertFails(getDoc(doc(tutor1Db, "dogs", "dog-a2")));
    await assertFails(getDoc(doc(tutor1Db, "auditLogs", "audit-1")));

    // Tutor pode atualizar apenas contato permitido no seu próprio cadastro
    await assertSucceeds(
      updateDoc(doc(tutor1Db, "tutors", TUTOR_A1_ID), {
        phone: "81988887777",
        updatedAt: serverTimestamp(),
      })
    );

    // Mas não pode alterar status, notas ou userId
    await assertFails(
      updateDoc(doc(tutor1Db, "tutors", TUTOR_A1_ID), {
        status: "archived",
        updatedAt: serverTimestamp(),
      })
    );
  });

  it("garante imutabilidade de avaliações comportamentais após criação por staff", async () => {
    await seedBaseData();
    const trainerDb = testEnv
      .authenticatedContext(TRAINER_A_UID, { orgId: ORG_A, role: "trainer" })
      .firestore();
    const tutor1Db = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .firestore();

    await assertSucceeds(
      setDoc(doc(trainerDb, "evaluations", "eval-1"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-a1",
        overallScore: 4,
        scores: [{ criterionId: "obedience", criterionName: "Obediência", score: 4 }],
        evaluatedAt: Timestamp.now(),
        evaluatorUid: TRAINER_A_UID,
        createdAt: serverTimestamp(),
      })
    );

    await assertSucceeds(getDoc(doc(tutor1Db, "evaluations", "eval-1")));

    // Avaliações históricas não podem ser alteradas nem excluídas nem pelo staff
    await assertFails(
      updateDoc(doc(trainerDb, "evaluations", "eval-1"), {
        overallScore: 5,
      })
    );
    await assertFails(deleteDoc(doc(trainerDb, "evaluations", "eval-1")));
  });

  it("impede criação direta de agendamento confirmado pelo cliente e protege avaliações do adestrador", async () => {
    await seedBaseData();
    const tutor1Db = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .firestore();
    const ownerADb = testEnv
      .authenticatedContext(OWNER_A_UID, { orgId: ORG_A, role: "owner" })
      .firestore();

    const futureStart = Timestamp.fromMillis(Date.now() + 172_800_000);
    const futureEnd = Timestamp.fromMillis(Date.now() + 172_800_000 + 3_600_000);

    // Tutor pode criar solicitação pending
    await assertSucceeds(
      setDoc(doc(tutor1Db, "appointments", "appt-new-pending"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-a1",
        modality: "in_person",
        status: "pending",
        startAt: futureStart,
        endAt: futureEnd,
        createdByUid: TUTOR_A1_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Mas NÃO pode criar agendamento já confirmed diretamente pelo cliente
    await assertFails(
      setDoc(doc(tutor1Db, "appointments", "appt-bypass-confirmed"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-a1",
        modality: "in_person",
        status: "confirmed",
        startAt: futureStart,
        endAt: futureEnd,
        createdByUid: TUTOR_A1_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Tutor NÃO pode avaliar atendimento que ainda está pending
    await assertFails(
      setDoc(doc(tutor1Db, "trainerReviews", "appt-pending-a1"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        appointmentId: "appt-pending-a1",
        overallRating: 5,
        createdByUid: TUTOR_A1_UID,
        createdAt: serverTimestamp(),
      })
    );

    // Tutor PODE avaliar 1x atendimento completed (ID == appointmentId)
    await assertSucceeds(
      setDoc(doc(tutor1Db, "trainerReviews", "appt-completed-a1"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        appointmentId: "appt-completed-a1",
        overallRating: 5,
        punctualityRating: 5,
        clarityRating: 5,
        careRating: 5,
        comment: "Excelente atendimento",
        createdByUid: TUTOR_A1_UID,
        createdAt: serverTimestamp(),
      })
    );

    // Nem o proprietário/adestrador pode editar ou excluir avaliação recebida
    await assertFails(
      updateDoc(doc(ownerADb, "trainerReviews", "appt-completed-a1"), {
        comment: "Editado",
      })
    );
    await assertFails(deleteDoc(doc(ownerADb, "trainerReviews", "appt-completed-a1")));
  });

  it("permite staff criar/editar prontuário completo de cão e registros de saúde, mantendo leitura restrita ao tutor dono", async () => {
    await seedBaseData();
    const trainerDb = testEnv
      .authenticatedContext(TRAINER_A_UID, { orgId: ORG_A, role: "trainer" })
      .firestore();
    const tutor1Db = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .firestore();
    const tutor2Db = testEnv
      .authenticatedContext(TUTOR_A2_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A2_ID,
      })
      .firestore();

    await assertSucceeds(
      setDoc(doc(trainerDb, "dogs", "dog-etapa3"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        name: "Bento",
        breed: "Labrador",
        sex: "male",
        size: "large",
        neutered: true,
        behaviorHistory: "Começou socialização aos 4 meses.",
        fears: ["Fogos", "Secador"],
        triggers: ["Motos na rua"],
        difficulties: ["Puxar na guia"],
        behaviorGoals: ["Passeio tranquilo"],
        observations: "Boa resposta a reforço positivo.",
        status: "active",
        createdByUid: TRAINER_A_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    await assertSucceeds(
      setDoc(doc(trainerDb, "dogHealthRecords", "hr-1"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-etapa3",
        recordType: "vaccine",
        title: "Vacina V10",
        description: "Dose anual aplicada.",
        createdByUid: TRAINER_A_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Tutor dono pode ler prontuário e histórico de saúde, mas não editar
    await assertSucceeds(getDoc(doc(tutor1Db, "dogs", "dog-etapa3")));
    await assertSucceeds(getDoc(doc(tutor1Db, "dogHealthRecords", "hr-1")));
    await assertFails(
      updateDoc(doc(tutor1Db, "dogs", "dog-etapa3"), {
        name: "Alterado",
        updatedAt: serverTimestamp(),
      })
    );

    // Outro tutor não pode ler
    await assertFails(getDoc(doc(tutor2Db, "dogs", "dog-etapa3")));
    await assertFails(getDoc(doc(tutor2Db, "dogHealthRecords", "hr-1")));
  });

  it("garante criação e imutabilidade de avaliações comportamentais, critérios e modelos", async () => {
    const ownerDb = testEnv
      .authenticatedContext(OWNER_A_UID, { orgId: ORG_A, role: "owner" })
      .firestore();
    const trainerDb = testEnv
      .authenticatedContext(TRAINER_A_UID, { orgId: ORG_A, role: "trainer" })
      .firestore();
    const tutor1Db = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .firestore();
    const tutor2Db = testEnv
      .authenticatedContext(TUTOR_A2_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A2_ID,
      })
      .firestore();
    const otherOrgDb = testEnv
      .authenticatedContext(OWNER_B_UID, { orgId: ORG_B, role: "owner" })
      .firestore();

    // Base válida da Etapa 3/4: cão pertencente ao TUTOR_A1_ID
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "dogs", "dog-eval-1"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        name: "Thor",
        status: "active",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    });

    // Staff cria critério e modelo de avaliação; tutor apenas lê; outra org não lê nem cria
    await assertSucceeds(
      setDoc(doc(trainerDb, "evaluationCriteria", "crit-obed"), {
        organizationId: ORG_A,
        templateId: null,
        name: "Obediência",
        description: "Resposta aos comandos básicos.",
        category: "Base",
        orderIndex: 0,
        minScore: 1,
        maxScore: 5,
        isActive: true,
        createdByUid: TRAINER_A_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    await assertSucceeds(
      setDoc(doc(ownerDb, "evaluationTemplates", "tpl-1"), {
        organizationId: ORG_A,
        name: "Modelo Completo",
        description: "10 critérios",
        criteriaIds: ["crit-obed"],
        isDefault: true,
        isActive: true,
        createdByUid: OWNER_A_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    await assertSucceeds(getDoc(doc(tutor1Db, "evaluationCriteria", "crit-obed")));
    await assertSucceeds(getDoc(doc(tutor1Db, "evaluationTemplates", "tpl-1")));
    await assertFails(
      setDoc(doc(tutor1Db, "evaluationCriteria", "crit-hack"), {
        organizationId: ORG_A,
        name: "Invasão",
        orderIndex: 1,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(otherOrgDb, "evaluationCriteria", "crit-obed")));

    // Staff registra avaliação imutável com notas de 1 a 5 e anexo escopado
    const validAttachmentPath = `organizations/${ORG_A}/tutors/${TUTOR_A1_ID}/evaluations/eval-1/foto.jpg`;
    await assertSucceeds(
      setDoc(doc(trainerDb, "evaluations", "eval-1"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-eval-1",
        templateId: "tpl-1",
        templateName: "Modelo Completo",
        overallScore: 4.5,
        scores: [
          { criterionId: "crit-obed", criterionName: "Obediência", score: 5, notes: "Excelente" },
          { criterionId: "crit-soc", criterionName: "Socialização", score: 4, notes: null },
        ],
        summary: "Ótima evolução na condução.",
        recommendations: "Manter treinos curtos diários.",
        attachments: [
          {
            storagePath: validAttachmentPath,
            mediaType: "image",
            url: "https://storage.googleapis.com/demo-bucket/foto.jpg",
            caption: "Postura em guia",
          },
        ],
        evaluatedAt: serverTimestamp(),
        evaluatorUid: TRAINER_A_UID,
        evaluatorName: "Jhon Adestrador",
        createdAt: serverTimestamp(),
      })
    );

    // Tutor dono lê; outro tutor e outra org NÃO leem
    await assertSucceeds(getDoc(doc(tutor1Db, "evaluations", "eval-1")));

    // Staff registra avaliação completa com 10 critérios e múltiplos anexos (foto + vídeo)
    await assertSucceeds(
      setDoc(doc(ownerDb, "evaluations", "eval-multi-att"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-eval-1",
        templateId: "tpl-1",
        templateName: "Modelo Completo",
        overallScore: 4.3,
        scores: Array.from({ length: 10 }, (_, idx) => ({
          criterionId: `crit-${idx}`,
          criterionName: `Critério ${idx + 1}`,
          score: idx % 2 === 0 ? 5 : 4,
          notes: "Observação do critério",
        })),
        summary: "Avaliação completa com 10 critérios e múltiplos anexos.",
        recommendations: "Continuar treinos diários.",
        attachments: [
          {
            storagePath: `organizations/${ORG_A}/tutors/${TUTOR_A1_ID}/evaluations/eval-multi-att/foto-1.jpg`,
            mediaType: "image",
            url: "https://storage.googleapis.com/demo-bucket/foto-1.jpg",
            caption: "Foto inicial",
          },
          {
            storagePath: `organizations/${ORG_A}/tutors/${TUTOR_A1_ID}/evaluations/eval-multi-att/video-1.mp4`,
            mediaType: "video",
            url: "http://127.0.0.1:9199/v0/b/demo/o/video-1.mp4",
            caption: "Vídeo de condução",
          },
        ],
        evaluatedAt: serverTimestamp(),
        evaluatorUid: OWNER_A_UID,
        evaluatorName: "Jhon Owner",
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(tutor2Db, "evaluations", "eval-1")));
    await assertFails(getDoc(doc(otherOrgDb, "evaluations", "eval-1")));

    // Imutabilidade: nem mesmo owner ou trainer podem alterar ou excluir avaliações
    await assertFails(
      updateDoc(doc(ownerDb, "evaluations", "eval-1"), {
        overallScore: 2,
      })
    );
    await assertFails(deleteDoc(doc(ownerDb, "evaluations", "eval-1")));
    await assertFails(deleteDoc(doc(trainerDb, "evaluations", "eval-1")));

    // Rejeita anexo fora do prefixo da org/tutor ou avaliação criada por tutor
    await assertFails(
      setDoc(doc(trainerDb, "evaluations", "eval-bad-att"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-eval-1",
        overallScore: 4,
        scores: [{ criterionId: "crit-obed", score: 4 }],
        attachments: [
          {
            storagePath: `organizations/${ORG_A}/tutors/${TUTOR_A2_ID}/evaluations/eval-bad-att/hack.jpg`,
            mediaType: "image",
          },
        ],
        evaluatedAt: serverTimestamp(),
        evaluatorUid: TRAINER_A_UID,
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(tutor1Db, "evaluations", "eval-tutor-forged"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-eval-1",
        overallScore: 5,
        scores: [{ criterionId: "crit-obed", score: 5 }],
        evaluatedAt: serverTimestamp(),
        evaluatorUid: TUTOR_A1_UID,
        createdAt: serverTimestamp(),
      })
    );
  });

  it("garante regras de biblioteca de exercícios, planos de treinamento e execuções (Etapa 5)", async () => {
    const ownerDb = testEnv
      .authenticatedContext(OWNER_A_UID, { orgId: ORG_A, role: "owner" })
      .firestore();
    const trainerDb = testEnv
      .authenticatedContext(TRAINER_A_UID, { orgId: ORG_A, role: "trainer" })
      .firestore();
    const tutor1Db = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .firestore();
    const tutor2Db = testEnv
      .authenticatedContext(TUTOR_A2_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A2_ID,
      })
      .firestore();
    const otherOrgDb = testEnv
      .authenticatedContext(OWNER_B_UID, { orgId: ORG_B, role: "owner" })
      .firestore();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "dogs", "dog-etapa5"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        name: "Maya",
        status: "active",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      await setDoc(doc(db, "exerciseCategories", "cat-org-b"), {
        organizationId: ORG_B,
        name: "Categoria B",
        orderIndex: 0,
        isActive: true,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    });

    // Staff cria categoria e exercício vinculados à org
    await assertSucceeds(
      setDoc(doc(trainerDb, "exerciseCategories", "cat-obed"), {
        organizationId: ORG_A,
        name: "Obediência Básica",
        description: "Comandos essenciais",
        orderIndex: 0,
        isActive: true,
        createdByUid: TRAINER_A_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    await assertSucceeds(
      setDoc(doc(ownerDb, "exercises", "ex-senta"), {
        organizationId: ORG_A,
        categoryId: "cat-obed",
        title: "Comando Senta",
        summary: "Sentar ao sinal manual e verbal.",
        instructions: "Praticar 5 repetições.",
        difficulty: "beginner",
        durationMinutes: 10,
        steps: ["Segurar petisco acima do focinho", "Marcar ao sentar"],
        tags: ["2x ao dia"],
        isActive: true,
        createdByUid: OWNER_A_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Rejeita exercício usando categoria de outra organização e escrita direta por tutor
    await assertFails(
      setDoc(doc(ownerDb, "exercises", "ex-cross-cat"), {
        organizationId: ORG_A,
        categoryId: "cat-org-b",
        title: "Inválido",
        isActive: true,
        createdByUid: OWNER_A_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(tutor1Db, "exercises", "ex-tutor-hack"), {
        organizationId: ORG_A,
        categoryId: "cat-obed",
        title: "Hack",
        isActive: true,
        createdByUid: TUTOR_A1_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Tutor da org pode ler biblioteca; outra org não lê
    await assertSucceeds(getDoc(doc(tutor1Db, "exerciseCategories", "cat-obed")));
    await assertSucceeds(getDoc(doc(tutor1Db, "exercises", "ex-senta")));
    await assertFails(getDoc(doc(otherOrgDb, "exercises", "ex-senta")));

    // Staff cria plano e exercício do plano
    await assertSucceeds(
      setDoc(doc(trainerDb, "trainingPlans", "plan-etapa5"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-etapa5",
        title: "Plano Inicial de Obediência",
        goalSummary: "Consolidar Senta e Deita",
        status: "active",
        progressPercent: 0,
        totalExercises: 1,
        completedExercises: 0,
        createdByUid: TRAINER_A_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    await assertSucceeds(
      setDoc(doc(trainerDb, "planExercises", "pe-1"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-etapa5",
        planId: "plan-etapa5",
        exerciseId: "ex-senta",
        title: "Comando Senta",
        orderIndex: 0,
        targetReps: 5,
        completedReps: 0,
        frequencyLabel: "2x ao dia",
        status: "pending",
        createdByUid: TRAINER_A_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Tutor dono lê plano e exercício, não pode editar diretamente, mas pode registrar execução
    await assertSucceeds(getDoc(doc(tutor1Db, "trainingPlans", "plan-etapa5")));
    await assertSucceeds(getDoc(doc(tutor1Db, "planExercises", "pe-1")));
    await assertFails(
      updateDoc(doc(tutor1Db, "planExercises", "pe-1"), {
        status: "mastered",
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(tutor1Db, "exerciseCompletions", "comp-1"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-etapa5",
        planId: "plan-etapa5",
        planExerciseId: "pe-1",
        exerciseId: "ex-senta",
        recordedByUid: TUTOR_A1_UID,
        recordedByRole: "tutor",
        notes: "Fez super bem na sala.",
        durationMinutes: 10,
        rating: 5,
        completedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      })
    );

    // Tutor não pode forjar role de adestrador, editar/excluir execução, nem ler plano de outro tutor
    await assertFails(
      setDoc(doc(tutor1Db, "exerciseCompletions", "comp-forged-role"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-etapa5",
        planId: "plan-etapa5",
        planExerciseId: "pe-1",
        recordedByUid: TUTOR_A1_UID,
        recordedByRole: "trainer",
        completedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(tutor1Db, "exerciseCompletions", "comp-1"), {
        notes: "Editado",
      })
    );
    await assertFails(deleteDoc(doc(ownerDb, "exerciseCompletions", "comp-1")));
    await assertFails(getDoc(doc(tutor2Db, "trainingPlans", "plan-etapa5")));
    await assertFails(getDoc(doc(tutor2Db, "exerciseCompletions", "comp-1")));
  });

  it("garante fluxo de tarefas, comprovações, serviços e solicitações (Etapa 6)", async () => {
    const ownerDb = testEnv
      .authenticatedContext(OWNER_A_UID, { orgId: ORG_A, role: "owner" })
      .firestore();
    const trainerDb = testEnv
      .authenticatedContext(TRAINER_A_UID, { orgId: ORG_A, role: "trainer" })
      .firestore();
    const tutor1Db = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .firestore();
    const tutor2Db = testEnv
      .authenticatedContext(TUTOR_A2_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A2_ID,
      })
      .firestore();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "dogs", "dog-etapa6"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        name: "Nina",
        status: "active",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    });

    // Staff cria modelo de tarefa e designa para o cão
    await assertSucceeds(
      setDoc(doc(trainerDb, "tasks", "task-tpl-1"), {
        organizationId: ORG_A,
        title: "Treino de Guia Frouxa",
        recurrence: "daily",
        requiresProof: true,
        isActive: true,
        createdByUid: TRAINER_A_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    const futureDue = Timestamp.fromDate(new Date(Date.now() + 86400 * 1000));
    await assertSucceeds(
      setDoc(doc(trainerDb, "taskAssignments", "assign-1"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-etapa6",
        taskId: "task-tpl-1",
        title: "Treino de Guia Frouxa",
        recurrence: "daily",
        requiresProof: true,
        status: "pending",
        dueAt: futureDue,
        assignedByUid: TRAINER_A_UID,
        createdByUid: TRAINER_A_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Tutor dono pode iniciar e enviar comprovação, mas NÃO pode aprovar sozinho
    await assertSucceeds(
      updateDoc(doc(tutor1Db, "taskAssignments", "assign-1"), {
        status: "in_progress",
        startedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(tutor1Db, "taskAssignments", "assign-1"), {
        status: "approved",
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(tutor1Db, "taskSubmissions", "sub-1"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-etapa6",
        assignmentId: "assign-1",
        submittedByUid: TUTOR_A1_UID,
        notes: "Realizou bem.",
        mediaType: "image",
        mediaUrl: "https://storage.googleapis.com/demo/prova.jpg",
        mediaPath: `organizations/${ORG_A}/tutors/${TUTOR_A1_ID}/tasks/assign-1/prova.jpg`,
        reviewStatus: "pending",
        feedback: null,
        reviewedByUid: null,
        reviewedAt: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(tutor1Db, "taskAssignments", "assign-1"), {
        status: "submitted",
        submittedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Tutor não pode ler nem comentar tarefa de outro tutor, nem aprovar taskSubmission
    await assertFails(getDoc(doc(tutor2Db, "taskAssignments", "assign-1")));
    await assertFails(
      updateDoc(doc(tutor1Db, "taskSubmissions", "sub-1"), {
        reviewStatus: "approved",
        updatedAt: serverTimestamp(),
      })
    );

    // Adestrador aprova tarefa e envio
    await assertSucceeds(
      updateDoc(doc(trainerDb, "taskAssignments", "assign-1"), {
        status: "approved",
        reviewNotes: "Excelente ritmo na guia!",
        reviewedByUid: TRAINER_A_UID,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(trainerDb, "taskSubmissions", "sub-1"), {
        reviewStatus: "approved",
        feedback: "Excelente ritmo na guia!",
        reviewedByUid: TRAINER_A_UID,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Serviços: staff publica catálogo; tutor cria solicitação apenas como "requested" sem preço/nota interna
    await assertSucceeds(
      setDoc(doc(ownerDb, "services", "svc-1"), {
        organizationId: ORG_A,
        name: "Aula Presencial Individual",
        modality: "in_person",
        durationMinutes: 60,
        isActive: true,
        allowTutorRequest: true,
        createdByUid: OWNER_A_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    await assertFails(
      setDoc(doc(tutor1Db, "serviceAssignments", "sreq-forged"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-etapa6",
        serviceId: "svc-1",
        status: "approved",
        requestedByUid: TUTOR_A1_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    await assertSucceeds(
      setDoc(doc(tutor1Db, "serviceAssignments", "sreq-1"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-etapa6",
        serviceId: "svc-1",
        serviceName: "Aula Presencial Individual",
        modality: "in_person",
        status: "requested",
        notes: "Preferência manhã.",
        staffNotes: null,
        requestedByUid: TUTOR_A1_UID,
        priceCents: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(ownerDb, "serviceAssignments", "sreq-1"), {
        status: "approved",
        staffNotes: "Confirmado para próxima semana.",
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(tutor2Db, "serviceAssignments", "sreq-1")));
  });

  it("garante regras de agenda, bloqueios, agendamentos e proteção server-only em slotLocks (Etapa 7)", async () => {
    const ownerDb = testEnv
      .authenticatedContext(OWNER_A_UID, { orgId: ORG_A, role: "owner" })
      .firestore();
    const trainerDb = testEnv
      .authenticatedContext(TRAINER_A_UID, { orgId: ORG_A, role: "trainer" })
      .firestore();
    const tutor1Db = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .firestore();
    const tutor2Db = testEnv
      .authenticatedContext(TUTOR_A2_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A2_ID,
      })
      .firestore();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "dogs", "dog-etapa7"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        name: "Boby",
        status: "active",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      await setDoc(doc(db, "slotLocks", "lock-server-1"), {
        organizationId: ORG_A,
        trainerUid: ORG_A,
        appointmentId: "appt-srv-1",
        startAt: Timestamp.fromDate(new Date(Date.now() + 3600 * 1000)),
        endAt: Timestamp.fromDate(new Date(Date.now() + 7200 * 1000)),
        createdAt: Timestamp.now(),
      });
    });

    // Staff configura disponibilidade e bloqueios; tutor apenas lê
    await assertSucceeds(
      setDoc(doc(ownerDb, "availabilityRules", "rule-seg"), {
        organizationId: ORG_A,
        trainerUid: ORG_A,
        dayOfWeek: 1,
        startTime: "08:00",
        endTime: "12:00",
        slotDurationMinutes: 60,
        bufferMinutes: 15,
        modalities: ["in_person", "online"],
        isActive: true,
        createdByUid: OWNER_A_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(getDoc(doc(tutor1Db, "availabilityRules", "rule-seg")));
    await assertFails(deleteDoc(doc(tutor1Db, "availabilityRules", "rule-seg")));

    await assertSucceeds(
      setDoc(doc(trainerDb, "blockedDates", "block-1"), {
        organizationId: ORG_A,
        trainerUid: ORG_A,
        date: "2026-12-25",
        allDay: true,
        reason: "Natal",
        createdByUid: TRAINER_A_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Membros da org leem slotLocks para ocultar ocupados, mas ninguém escreve/exclui pelo cliente
    await assertSucceeds(getDoc(doc(tutor1Db, "slotLocks", "lock-server-1")));
    await assertFails(deleteDoc(doc(ownerDb, "slotLocks", "lock-server-1")));

    // Tutor cria solicitação pendente futura; criação no passado ou confirmada direta falha
    const startAt = Timestamp.fromDate(new Date(Date.now() + 86400 * 1000));
    const endAt = Timestamp.fromDate(new Date(Date.now() + 90000 * 1000));
    await assertSucceeds(
      setDoc(doc(tutor1Db, "appointments", "appt-e7-1"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-etapa7",
        modality: "online",
        status: "pending",
        startAt,
        endAt,
        timezone: "America/Recife",
        createdByUid: TUTOR_A1_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Staff não pode confirmar diretamente sem transação Cloud Function
    await assertFails(
      updateDoc(doc(trainerDb, "appointments", "appt-e7-1"), {
        status: "confirmed",
        updatedAt: serverTimestamp(),
      })
    );

    // Tutor dono pode cancelar sua solicitação; outro tutor não pode ler
    await assertFails(getDoc(doc(tutor2Db, "appointments", "appt-e7-1")));
    await assertSucceeds(
      updateDoc(doc(tutor1Db, "appointments", "appt-e7-1"), {
        status: "cancelled",
        cancelReason: "Mudança de plano",
        updatedAt: serverTimestamp(),
      })
    );
  });

  it("permite avaliações pós-atendimento concluído (imutáveis), respostas do staff e moderação exclusiva do proprietário (Etapa 8)", async () => {
    await seedBaseData();
    const ownerDb = testEnv
      .authenticatedContext(OWNER_A_UID, { orgId: ORG_A, role: "owner" })
      .firestore();
    const trainerDb = testEnv
      .authenticatedContext(TRAINER_A_UID, { orgId: ORG_A, role: "trainer" })
      .firestore();
    const tutor1Db = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .firestore();
    const tutor2Db = testEnv
      .authenticatedContext(TUTOR_A2_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A2_ID,
      })
      .firestore();

    // Tutor dono avalia atendimento concluído (docId == appointmentId)
    await assertSucceeds(
      setDoc(doc(tutor1Db, "trainerReviews", "appt-completed-a1"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        appointmentId: "appt-completed-a1",
        trainerUid: TRAINER_A_UID,
        overallRating: 5,
        punctualityRating: 5,
        clarityRating: 5,
        careRating: 5,
        comment: "Atendimento excelente e didático!",
        wouldRecommend: true,
        createdByUid: TUTOR_A1_UID,
        createdAt: serverTimestamp(),
      })
    );

    // Bloqueia avaliação de atendimento pendente, de outro tutor, alteração ou exclusão
    await assertFails(
      setDoc(doc(tutor1Db, "trainerReviews", "appt-pending-a1"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        appointmentId: "appt-pending-a1",
        overallRating: 5,
        createdByUid: TUTOR_A1_UID,
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(tutor2Db, "trainerReviews", "appt-completed-a1")));
    await assertFails(
      updateDoc(doc(trainerDb, "trainerReviews", "appt-completed-a1"), {
        overallRating: 1,
      })
    );
    await assertFails(deleteDoc(doc(ownerDb, "trainerReviews", "appt-completed-a1")));

    // Staff responde à avaliação; tutor não pode criar resposta
    await assertSucceeds(
      setDoc(doc(trainerDb, "reviewResponses", "resp-1"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        reviewId: "appt-completed-a1",
        responderUid: TRAINER_A_UID,
        responderName: "Jhon Adestrador",
        message: "Obrigado pela confiança!",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(getDoc(doc(tutor1Db, "reviewResponses", "resp-1")));
    await assertFails(getDoc(doc(tutor2Db, "reviewResponses", "resp-1")));
    await assertFails(
      setDoc(doc(tutor1Db, "reviewResponses", "resp-hack"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        reviewId: "appt-completed-a1",
        responderUid: TUTOR_A1_UID,
        message: "Hack",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Staff reporta contestação, mas somente proprietário (owner) resolve
    await assertSucceeds(
      setDoc(doc(trainerDb, "reviewReports", "rep-1"), {
        organizationId: ORG_A,
        reviewId: "appt-completed-a1",
        reportedByUid: TRAINER_A_UID,
        reason: "inaccurate",
        details: "Divergência de horário informado.",
        status: "open",
        resolutionNotes: null,
        resolvedByUid: null,
        resolvedAt: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(trainerDb, "reviewReports", "rep-1"), {
        status: "resolved",
        resolutionNotes: "Auto-resolução",
        resolvedByUid: TRAINER_A_UID,
        resolvedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(ownerDb, "reviewReports", "rep-1"), {
        status: "resolved",
        resolutionNotes: "Analisado pela direção.",
        resolvedByUid: OWNER_A_UID,
        resolvedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });

  it("isola vídeos privados, notificações server-created, preferências e push subscriptions (Etapa 9)", async () => {
    await seedBaseData();
    const trainerDb = testEnv
      .authenticatedContext(TRAINER_A_UID, { orgId: ORG_A, role: "trainer" })
      .firestore();
    const tutor1Db = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .firestore();
    const tutor2Db = testEnv
      .authenticatedContext(TUTOR_A2_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A2_ID,
      })
      .firestore();

    await assertSucceeds(
      setDoc(doc(tutor1Db, "videoSubmissions", "vid-1"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-a1",
        title: "Treino de senta no quintal",
        storagePath: `organizations/${ORG_A}/tutors/${TUTOR_A1_ID}/videos/vid-1/treino.mp4`,
        videoUrl: "http://127.0.0.1:9199/v0/b/demo/o/treino.mp4",
        mimeType: "video/mp4",
        fileSizeBytes: 2048,
        status: "awaiting_review",
        trainerFeedback: null,
        reviewedByUid: null,
        reviewedAt: null,
        uploadedByUid: TUTOR_A1_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Tutor não pode enviar para outro cão nem auto-aprovar feedback; outro tutor bloqueado
    await assertFails(
      setDoc(doc(tutor1Db, "videoSubmissions", "vid-hack"), {
        organizationId: ORG_A,
        tutorId: TUTOR_A1_ID,
        dogId: "dog-a2",
        title: "Invasão",
        storagePath: `organizations/${ORG_A}/tutors/${TUTOR_A1_ID}/videos/vid-hack/x.mp4`,
        status: "reviewed",
        uploadedByUid: TUTOR_A1_UID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(tutor2Db, "videoSubmissions", "vid-1")));

    // Staff analisa e envia feedback
    await assertSucceeds(
      updateDoc(doc(trainerDb, "videoSubmissions", "vid-1"), {
        status: "reviewed",
        trainerFeedback: "Ótima postura de guia e marcação!",
        reviewedByUid: TRAINER_A_UID,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(deleteDoc(doc(trainerDb, "videoSubmissions", "vid-1")));

    // Notificações criadas apenas pelo servidor; usuário dono apenas lê e marca como lida
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "notifications", "notif-1"), {
        organizationId: ORG_A,
        userId: TUTOR_A1_UID,
        type: "video.reviewed",
        title: "Feedback no vídeo",
        body: "Seu vídeo foi analisado.",
        link: "/tutor/evolucao",
        entityType: "videoSubmissions",
        entityId: "vid-1",
        read: false,
        readAt: null,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    });

    await assertSucceeds(getDoc(doc(tutor1Db, "notifications", "notif-1")));
    await assertFails(getDoc(doc(tutor2Db, "notifications", "notif-1")));
    await assertSucceeds(
      updateDoc(doc(tutor1Db, "notifications", "notif-1"), {
        read: true,
        readAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(tutor1Db, "notifications", "notif-client"), {
        organizationId: ORG_A,
        userId: TUTOR_A1_UID,
        type: "custom",
        title: "Fake",
        read: false,
        createdAt: serverTimestamp(),
      })
    );
    await assertFails(deleteDoc(doc(tutor1Db, "notifications", "notif-1")));

    // Preferências e inscrições push isoladas por userId
    await assertSucceeds(
      setDoc(doc(tutor1Db, "notificationPreferences", TUTOR_A1_UID), {
        organizationId: ORG_A,
        userId: TUTOR_A1_UID,
        emailEnabled: true,
        pushEnabled: true,
        inAppEnabled: true,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(tutor2Db, "notificationPreferences", TUTOR_A1_UID)));

    await assertSucceeds(
      setDoc(doc(tutor1Db, "pushSubscriptions", "sub-t1"), {
        organizationId: ORG_A,
        userId: TUTOR_A1_UID,
        token: "fcm-token-demo-01",
        platform: "web",
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(tutor2Db, "pushSubscriptions", "sub-t1")));
    await assertSucceeds(deleteDoc(doc(tutor1Db, "pushSubscriptions", "sub-t1")));
  });

  it("restringe configurações white-label da organização e leitura de auditoria/automações ao proprietário (Etapa 10)", async () => {
    await seedBaseData();
    const ownerDb = testEnv
      .authenticatedContext(OWNER_A_UID, { orgId: ORG_A, role: "owner" })
      .firestore();
    const trainerDb = testEnv
      .authenticatedContext(TRAINER_A_UID, { orgId: ORG_A, role: "trainer" })
      .firestore();
    const tutor1Db = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .firestore();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "automationExecutions", "exec-1"), {
        organizationId: ORG_A,
        triggerType: "appointment.confirmed",
        targetUserId: TUTOR_A1_UID,
        entityType: "appointments",
        entityId: "appt-completed-a1",
        status: "completed",
        createdAt: Timestamp.now(),
      });

      // Popula campos opcionais completos (equivalente ao bootstrapOrganization) para validar budget de expressões
      await updateDoc(doc(ctx.firestore(), "organizations", ORG_A), {
        email: "contato@jhondogtrainer.com",
        phone: "8133334444",
        whatsapp: "81999990000",
        bookingSettings: {
          slotDurationMinutes: 60,
          bufferMinutes: 15,
          maxAdvanceDays: 60,
          minNoticeHours: 4,
          allowTutorRequest: true,
          autoConfirm: false,
          workingDays: [1, 2, 3, 4, 5],
        },
        notificationSettings: {
          emailReminders: true,
          pushReminders: true,
          reminderHoursBefore: 24,
        },
      });
    });

    // Owner atualiza marca e parâmetros permitidos com todos os subcampos populados (sem exceder limite de expressões)
    await assertSucceeds(
      updateDoc(doc(ownerDb, "organizations", ORG_A), {
        name: "Jhon Academy",
        tradeName: "Jhon Academy",
        tagline: "Educação Canina",
        description: "Metodologia positiva completa.",
        primaryColor: "#1B3B2B",
        secondaryColor: "#C9BFA9",
        logoUrl: "http://127.0.0.1:9199/v0/b/demo/o/logo.png",
        logoPath: `organizations/${ORG_A}/brand/logo.png`,
        timezone: "America/Recife",
        updatedAt: serverTimestamp(),
      })
    );

    // Owner NÃO pode alterar campos imutáveis (slug/plan/ownerUid) nem Trainer/Tutor editar organização
    await assertFails(
      updateDoc(doc(ownerDb, "organizations", ORG_A), {
        plan: "enterprise",
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(trainerDb, "organizations", ORG_A), {
        tradeName: "Hack",
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(tutor1Db, "organizations", ORG_A), {
        tradeName: "Hack",
        updatedAt: serverTimestamp(),
      })
    );

    // Auditoria e automações: somente owner da org lê e ninguém cria no cliente
    await assertSucceeds(getDoc(doc(ownerDb, "auditLogs", "audit-1")));
    await assertSucceeds(getDoc(doc(ownerDb, "automationExecutions", "exec-1")));
    await assertFails(getDoc(doc(trainerDb, "auditLogs", "audit-1")));
    await assertFails(getDoc(doc(tutor1Db, "automationExecutions", "exec-1")));
    await assertFails(
      setDoc(doc(ownerDb, "automationExecutions", "exec-hack"), {
        organizationId: ORG_A,
        triggerType: "manual",
        status: "completed",
        createdAt: serverTimestamp(),
      })
    );
  });
});

describe("Cloud Storage Security Rules — JHON DOG TRAINER", () => {
  it("garante armazenamento privado de fotos de cães (staff envia, apenas staff/tutor dono leem)", async () => {
    const ownerAStorage = testEnv
      .authenticatedContext(OWNER_A_UID, { orgId: ORG_A, role: "owner" })
      .storage();
    const tutor1Storage = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .storage();
    const tutor2Storage = testEnv
      .authenticatedContext(TUTOR_A2_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A2_ID,
      })
      .storage();

    const photoPath = `organizations/${ORG_A}/tutors/${TUTOR_A1_ID}/dogs/dog-etapa3/perfil.jpg`;
    const sampleBytes = new Uint8Array([255, 216, 255, 224]);

    await assertSucceeds(
      uploadBytes(ref(ownerAStorage, photoPath), sampleBytes, {
        contentType: "image/jpeg",
      })
    );

    // Tutor não pode sobrescrever foto de cão diretamente
    await assertFails(
      uploadBytes(ref(tutor1Storage, photoPath), sampleBytes, {
        contentType: "image/jpeg",
      })
    );

    // Dono do cão lê; outro tutor não lê
    await assertSucceeds(getBytes(ref(tutor1Storage, photoPath)));
    await assertFails(getBytes(ref(tutor2Storage, photoPath)));
  });

  it("garante armazenamento privado de vídeos por organização/tutor e valida MIME type", async () => {
    const tutor1Storage = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .storage();
    const tutor2Storage = testEnv
      .authenticatedContext(TUTOR_A2_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A2_ID,
      })
      .storage();
    const ownerAStorage = testEnv
      .authenticatedContext(OWNER_A_UID, { orgId: ORG_A, role: "owner" })
      .storage();
    const ownerBStorage = testEnv
      .authenticatedContext(OWNER_B_UID, { orgId: ORG_B, role: "owner" })
      .storage();

    const validPath = `organizations/${ORG_A}/tutors/${TUTOR_A1_ID}/videos/sub-1/treino.mp4`;
    const sampleBytes = new Uint8Array([0, 1, 2, 3, 4, 5]);

    // Upload válido MP4 pelo tutor dono
    await assertSucceeds(
      uploadBytes(ref(tutor1Storage, validPath), sampleBytes, {
        contentType: "video/mp4",
      })
    );

    // Rejeita upload com MIME não permitido
    await assertFails(
      uploadBytes(
        ref(tutor1Storage, `organizations/${ORG_A}/tutors/${TUTOR_A1_ID}/videos/sub-2/bad.exe`),
        sampleBytes,
        { contentType: "application/x-msdownload" }
      )
    );

    // Rejeita tutor 1 subindo arquivo na pasta do tutor 2
    await assertFails(
      uploadBytes(
        ref(tutor1Storage, `organizations/${ORG_A}/tutors/${TUTOR_A2_ID}/videos/sub-3/hack.mp4`),
        sampleBytes,
        { contentType: "video/mp4" }
      )
    );

    // Dono do vídeo e staff da mesma org conseguem ler
    await assertSucceeds(getBytes(ref(tutor1Storage, validPath)));
    await assertSucceeds(getBytes(ref(ownerAStorage, validPath)));

    // Outro tutor da mesma org e owner de outra org NÃO conseguem ler
    await assertFails(getBytes(ref(tutor2Storage, validPath)));
    await assertFails(getBytes(ref(ownerBStorage, validPath)));
  });

  it("garante anexos privados de avaliações comportamentais (apenas staff envia, nunca exclui, dono/staff lê)", async () => {
    const ownerAStorage = testEnv
      .authenticatedContext(OWNER_A_UID, { orgId: ORG_A, role: "owner" })
      .storage();
    const trainerAStorage = testEnv
      .authenticatedContext(TRAINER_A_UID, { orgId: ORG_A, role: "trainer" })
      .storage();
    const tutor1Storage = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .storage();
    const tutor2Storage = testEnv
      .authenticatedContext(TUTOR_A2_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A2_ID,
      })
      .storage();
    const ownerBStorage = testEnv
      .authenticatedContext(OWNER_B_UID, { orgId: ORG_B, role: "owner" })
      .storage();

    const imgPath = `organizations/${ORG_A}/tutors/${TUTOR_A1_ID}/evaluations/eval-att-1/postura.jpg`;
    const sampleBytes = new Uint8Array([255, 216, 255, 224]);

    // Adestrador pode enviar foto/vídeo da avaliação
    await assertSucceeds(
      uploadBytes(ref(trainerAStorage, imgPath), sampleBytes, {
        contentType: "image/jpeg",
      })
    );

    // Tutor não pode enviar nem apagar anexos de avaliação; owner também não pode apagar (imutável)
    await assertFails(
      uploadBytes(ref(tutor1Storage, imgPath), sampleBytes, {
        contentType: "image/jpeg",
      })
    );
    await assertFails(deleteObject(ref(ownerAStorage, imgPath)));

    // Rejeita MIME inválido
    await assertFails(
      uploadBytes(
        ref(
          ownerAStorage,
          `organizations/${ORG_A}/tutors/${TUTOR_A1_ID}/evaluations/eval-att-2/doc.pdf`
        ),
        sampleBytes,
        { contentType: "application/pdf" }
      )
    );

    // Dono do cão e staff da org leem; outro tutor e outra org não leem
    await assertSucceeds(getBytes(ref(tutor1Storage, imgPath)));
    await assertSucceeds(getBytes(ref(ownerAStorage, imgPath)));
    await assertFails(getBytes(ref(tutor2Storage, imgPath)));
    await assertFails(getBytes(ref(ownerBStorage, imgPath)));
  });

  it("garante armazenamento da biblioteca de exercícios (staff envia/exclui, membros da org leem, outra org bloqueada)", async () => {
    const trainerAStorage = testEnv
      .authenticatedContext(TRAINER_A_UID, { orgId: ORG_A, role: "trainer" })
      .storage();
    const tutor1Storage = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .storage();
    const ownerBStorage = testEnv
      .authenticatedContext(OWNER_B_UID, { orgId: ORG_B, role: "owner" })
      .storage();

    const videoPath = `organizations/${ORG_A}/exercises/ex-senta/senta.mp4`;
    const sampleBytes = new Uint8Array([0, 0, 0, 24]);

    await assertSucceeds(
      uploadBytes(ref(trainerAStorage, videoPath), sampleBytes, {
        contentType: "video/mp4",
      })
    );
    await assertFails(
      uploadBytes(ref(tutor1Storage, videoPath), sampleBytes, {
        contentType: "video/mp4",
      })
    );
    await assertSucceeds(getBytes(ref(tutor1Storage, videoPath)));
    await assertFails(getBytes(ref(ownerBStorage, videoPath)));
    await assertFails(deleteObject(ref(tutor1Storage, videoPath)));
    await assertSucceeds(deleteObject(ref(trainerAStorage, videoPath)));
  });

  it("garante armazenamento privado de comprovações de tarefas (tutor/staff cria sem excluir/alterar, outra org/tutor bloqueados)", async () => {
    const trainerAStorage = testEnv
      .authenticatedContext(TRAINER_A_UID, { orgId: ORG_A, role: "trainer" })
      .storage();
    const tutor1Storage = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .storage();
    const tutor2Storage = testEnv
      .authenticatedContext(TUTOR_A2_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A2_ID,
      })
      .storage();

    const proofPath = `organizations/${ORG_A}/tutors/${TUTOR_A1_ID}/tasks/assign-1/prova.jpg`;
    const sampleBytes = new Uint8Array([255, 216, 255, 224]);

    // Tutor dono pode subir comprovação em foto/vídeo
    await assertSucceeds(
      uploadBytes(ref(tutor1Storage, proofPath), sampleBytes, {
        contentType: "image/jpeg",
      })
    );

    // Não permite exclusão por tutor ou staff
    await assertFails(deleteObject(ref(tutor1Storage, proofPath)));
    await assertFails(deleteObject(ref(trainerAStorage, proofPath)));

    // Staff e tutor dono leem; outro tutor bloqueado
    await assertSucceeds(getBytes(ref(trainerAStorage, proofPath)));
    await assertSucceeds(getBytes(ref(tutor1Storage, proofPath)));
    await assertFails(getBytes(ref(tutor2Storage, proofPath)));
  });

  it("restringe logomarca white-label da organização ao proprietário no upload/exclusão e permite leitura para membros da org", async () => {
    const ownerAStorage = testEnv
      .authenticatedContext(OWNER_A_UID, { orgId: ORG_A, role: "owner" })
      .storage();
    const trainerAStorage = testEnv
      .authenticatedContext(TRAINER_A_UID, { orgId: ORG_A, role: "trainer" })
      .storage();
    const tutor1Storage = testEnv
      .authenticatedContext(TUTOR_A1_UID, {
        orgId: ORG_A,
        role: "tutor",
        tutorId: TUTOR_A1_ID,
      })
      .storage();
    const ownerBStorage = testEnv
      .authenticatedContext(OWNER_B_UID, { orgId: ORG_B, role: "owner" })
      .storage();

    const logoPath = `organizations/${ORG_A}/brand/logo-oficial.png`;
    const sampleBytes = new Uint8Array([137, 80, 78, 71]);

    await assertSucceeds(
      uploadBytes(ref(ownerAStorage, logoPath), sampleBytes, {
        contentType: "image/png",
      })
    );
    await assertFails(
      uploadBytes(ref(trainerAStorage, logoPath), sampleBytes, {
        contentType: "image/png",
      })
    );
    await assertFails(
      uploadBytes(ref(tutor1Storage, logoPath), sampleBytes, {
        contentType: "image/png",
      })
    );

    await assertSucceeds(getBytes(ref(tutor1Storage, logoPath)));
    await assertSucceeds(getBytes(ref(trainerAStorage, logoPath)));
    await assertFails(getBytes(ref(ownerBStorage, logoPath)));

    await assertFails(deleteObject(ref(trainerAStorage, logoPath)));
    await assertSucceeds(deleteObject(ref(ownerAStorage, logoPath)));
  });
});
