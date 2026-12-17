import type { AccountRole, TrackAudienceRole } from "./supabase";

export function canViewTrack(
  audienceRoles: TrackAudienceRole[],
  accountRole: AccountRole,
): boolean {
  return (
    accountRole === "Admin" ||
    audienceRoles.includes(accountRole) ||
    audienceRoles.includes("Others")
  );
}
