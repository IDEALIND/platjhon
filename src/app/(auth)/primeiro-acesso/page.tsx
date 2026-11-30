import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { BootstrapOwnerForm } from "@/components/auth/bootstrap-owner-form";
import { isPlatformInitializedServer } from "@/lib/server/firebase-operations";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Configuração Inicial",
};

async function BootstrapGate() {
  await connection();
  const initialized = await isPlatformInitializedServer();
  if (initialized) {
    redirect("/login");
  }
  return <BootstrapOwnerForm />;
}

export default function PrimeiroAcessoPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      }
    >
      <BootstrapGate />
    </Suspense>
  );
}
