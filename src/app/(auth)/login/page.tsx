import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { LoginForm } from "@/components/auth/login-form";
import { isPlatformInitializedServer } from "@/lib/server/firebase-operations";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Entrar",
};

async function LoginGate() {
  await connection();
  const initialized = await isPlatformInitializedServer();
  return <LoginForm allowFirstAccess={!initialized} />;
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      }
    >
      <LoginGate />
    </Suspense>
  );
}
