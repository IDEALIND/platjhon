"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  onIdTokenChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  getFirebaseAuth,
  initAppCheckClient,
} from "@/lib/firebase/client";
import { callServerApi } from "@/lib/firebase/server-api";
import { isFirebaseClientConfigured } from "@/lib/firebase/config";
import { getDefaultRouteForRole, type AppRole } from "@/lib/auth/types";

interface AuthClaims {
  orgId: string | null;
  role: AppRole | null;
  tutorId: string | null;
}

interface AuthContextValue {
  user: User | null;
  claims: AuthClaims;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ role: AppRole | null; orgId: string | null }>;
  bootstrapOwner: (input: {
    organizationName: string;
    ownerName: string;
    email: string;
    password: string;
  }) => Promise<{ orgId: string; role: AppRole }>;
  sendPasswordReset: (email: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  syncSessionCookie: (targetUser?: User | null) => Promise<{ role: AppRole | null; orgId: string | null }>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

function extractClaims(rawClaims: Record<string, unknown>): AuthClaims {
  const role =
    rawClaims.role === "owner" ||
    rawClaims.role === "trainer" ||
    rawClaims.role === "tutor"
      ? rawClaims.role
      : null;

  return {
    orgId: typeof rawClaims.orgId === "string" ? rawClaims.orgId : null,
    role,
    tutorId: typeof rawClaims.tutorId === "string" ? rawClaims.tutorId : null,
  };
}

export function getFirebaseAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: string }).code)
      : "";

  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "E-mail ou senha inválidos.";
    case "auth/email-already-in-use":
      return "Este e-mail já está cadastrado. Faça login para continuar.";
    case "auth/weak-password":
      return "A senha informada é muito fraca. Utilize pelo menos 8 caracteres.";
    case "auth/too-many-requests":
      return "Muitas tentativas seguidas. Aguarde alguns minutos antes de tentar novamente.";
    case "auth/user-disabled":
      return "Esta conta foi desativada pelo administrador.";
    case "auth/requires-recent-login":
      return "Por segurança, faça login novamente antes de alterar sua senha.";
    case "auth/network-request-failed":
      return "Não foi possível conectar ao serviço de autenticação. Verifique sua conexão.";
    default:
      return error instanceof Error
        ? error.message
        : "Não foi possível concluir a operação de autenticação.";
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = React.useState<User | null>(null);
  const [claims, setClaims] = React.useState<AuthClaims>({
    orgId: null,
    role: null,
    tutorId: null,
  });
  const [loading, setLoading] = React.useState(() => isFirebaseClientConfigured());

  const syncSessionCookie = React.useCallback(async (targetUser?: User | null) => {
    const activeUser = targetUser ?? getFirebaseAuth().currentUser;
    if (!activeUser) {
      await fetch("/api/auth/session", { method: "DELETE" });
      return { role: null, orgId: null };
    }

    const tokenResult = await activeUser.getIdTokenResult(true);
    const parsedClaims = extractClaims(tokenResult.claims);

    const response = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: tokenResult.token }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(payload.error || "Falha ao registrar sessão segura no servidor.");
    }

    setClaims(parsedClaims);
    return { role: parsedClaims.role, orgId: parsedClaims.orgId };
  }, []);

  React.useEffect(() => {
    if (!isFirebaseClientConfigured()) {
      return;
    }

    initAppCheckClient();
    const auth = getFirebaseAuth();

    const unsubscribe = onIdTokenChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const tokenResult = await firebaseUser.getIdTokenResult();
          setClaims(extractClaims(tokenResult.claims));
        } catch {
          setClaims({ orgId: null, role: null, tutorId: null });
        }
      } else {
        setClaims({ orgId: null, role: null, tutorId: null });
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signIn = React.useCallback(
    async (email: string, password: string) => {
      const auth = getFirebaseAuth();
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);

      let tokenResult = await credential.user.getIdTokenResult();
      let parsed = extractClaims(tokenResult.claims);

      // Se ainda não houver claims no token, tenta sincronizar via API do servidor
      if (!parsed.orgId || !parsed.role) {
        try {
          await callServerApi(
            "/api/server/sync-session-claims",
            {},
            { idToken: tokenResult.token }
          );
          tokenResult = await credential.user.getIdTokenResult(true);
          parsed = extractClaims(tokenResult.claims);
        } catch {
          // Usuário novo sem organização será direcionado ao fluxo de primeiro acesso
        }
      }

      await syncSessionCookie(credential.user);
      return { role: parsed.role, orgId: parsed.orgId };
    },
    [syncSessionCookie]
  );

  const bootstrapOwner = React.useCallback(
    async (input: {
      organizationName: string;
      ownerName: string;
      email: string;
      password: string;
    }) => {
      const auth = getFirebaseAuth();
      let activeUser = auth.currentUser;

      if (!activeUser) {
        const statusRes = await fetch("/api/server/setup-status", {
          cache: "no-store",
        });
        if (statusRes.ok) {
          const status = (await statusRes.json().catch(() => ({}))) as {
            initialized?: boolean;
          };
          if (status.initialized) {
            throw new Error(
              "A plataforma já foi configurada por um proprietário. Entre pela tela de login."
            );
          }
        }

        const created = await createUserWithEmailAndPassword(
          auth,
          input.email.trim(),
          input.password
        );
        activeUser = created.user;
        await updateProfile(activeUser, { displayName: input.ownerName.trim() });
      }

      const result = await callServerApi<{ orgId: string; role: AppRole }>(
        "/api/server/bootstrap-organization",
        {
          organizationName: input.organizationName.trim(),
          ownerName: input.ownerName.trim(),
        },
        { idToken: await activeUser.getIdToken() }
      );

      await syncSessionCookie(activeUser);
      return {
        orgId: result.orgId,
        role: result.role,
      };
    },
    [syncSessionCookie]
  );

  const sendPasswordReset = React.useCallback(async (email: string) => {
    const auth = getFirebaseAuth();
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const changePassword = React.useCallback(
    async (currentPassword: string, newPassword: string) => {
      const auth = getFirebaseAuth();
      const currentUser = auth.currentUser;
      if (!currentUser || !currentUser.email) {
        throw new Error("Sessão não encontrada. Faça login novamente.");
      }

      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPassword);
    },
    []
  );

  const logout = React.useCallback(async () => {
    try {
      await fetch("/api/auth/session", { method: "DELETE" });
    } finally {
      if (isFirebaseClientConfigured()) {
        await signOut(getFirebaseAuth());
      }
      setUser(null);
      setClaims({ orgId: null, role: null, tutorId: null });
      router.push("/login");
      router.refresh();
    }
  }, [router]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      claims,
      loading,
      signIn,
      bootstrapOwner,
      sendPasswordReset,
      changePassword,
      logout,
      syncSessionCookie,
    }),
    [
      user,
      claims,
      loading,
      signIn,
      bootstrapOwner,
      sendPasswordReset,
      changePassword,
      logout,
      syncSessionCookie,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth deve ser utilizado dentro de AuthProvider.");
  }
  return ctx;
}

export { getDefaultRouteForRole };
