import { Suspense } from "react";
import { TutorShell } from "@/components/layout/tutor-shell";
import { requirePortalSession } from "@/lib/auth/session";
import { Skeleton } from "@/components/ui/skeleton";

async function TutorProtectedBoundary({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requirePortalSession(["tutor"]);
  return <TutorShell session={session}>{children}</TutorShell>;
}

export default function TutorLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-4 space-y-4">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      }
    >
      <TutorProtectedBoundary>{children}</TutorProtectedBoundary>
    </Suspense>
  );
}
