import {
  AccountRolePreference,
  EffectiveProjectAccess,
  Project,
  UserProfile,
} from "../types/domain";

// The role chosen at sign-up is stored in the Supabase user metadata. Accounts
// created by an invitation have no stored role: they are crew leaders if they
// belong to a project, otherwise "owner" is assumed.
export function resolveDefaultRole(
  storedRole: unknown,
  isInvitedMember: boolean
): AccountRolePreference {
  if (storedRole === "owner" || storedRole === "crew_leader") return storedRole;
  return isInvitedMember ? "crew_leader" : "owner";
}

// Roles are per project. Without a project there is nothing to derive the role
// from, so the label shows the account role. Display only: access never uses it.
export function getRoleLabel(
  user: UserProfile | null,
  project: Project | null,
  access: EffectiveProjectAccess
): string {
  const isOwner = project ? access.isOwner : user?.defaultRole === "owner";
  return isOwner ? "Household Owner" : "Crew Leader";
}
