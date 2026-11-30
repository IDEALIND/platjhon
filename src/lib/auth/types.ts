export type AppRole = "owner" | "trainer" | "tutor";

export interface SessionUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  orgId: string | null;
  role: AppRole | null;
  tutorId: string | null;
  memberId: string | null;
}

export function isStaffRole(role: AppRole | null | undefined): boolean {
  return role === "owner" || role === "trainer";
}

export function getDefaultRouteForRole(role: AppRole | null | undefined): string {
  if (role === "owner" || role === "trainer") return "/admin";
  if (role === "tutor") return "/tutor";
  return "/login";
}
