import { Suspense } from "react";
import { AdminShell } from "@/components/layout/admin-shell";
import { requirePortalSession } from "@/lib/auth/session";
import { Skeleton } from "@/components/ui/skeleton";

async function AdminProtectedBoundary({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requirePortalSession(["owner", "trainer"]);
  return <AdminShell session={session}>{children}</AdminShell>;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-6 space-y-4">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      }
    >
      <AdminProtectedBoundary>{children}</AdminProtectedBoundary>
    </Suspense>
  );
}
