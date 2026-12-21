import { describe, expect, it } from "vitest";
import { AccountRolePreference, Project, UserProfile } from "../types/domain";
import { resolveProjectAccess } from "./permissions";
import { getRoleLabel, resolveDefaultRole } from "./roles";

const user = (defaultRole: AccountRolePreference): UserProfile => ({
  id: "u1",
  email: "u1@test.local",
  fullName: "User One",
  emailVerified: true,
  defaultRole,
});

const project = (ownerId: string): Project => ({
  id: "p1",
  ownerId,
  name: "P1",
  projectType: "new_build",
  startDate: "2026-12-01",
  status: "active",
  totalPlannedBudget: 20_000_000,
  categories: [],
  stages: [],
});

const labelFor = (u: UserProfile, p: Project | null) =>
  getRoleLabel(u, p, resolveProjectAccess(u, p, []));

describe("resolveDefaultRole", () => {
  it("uses the role stored at sign-up", () => {
    expect(resolveDefaultRole("owner", false)).toBe("owner");
    expect(resolveDefaultRole("crew_leader", false)).toBe("crew_leader");
    expect(resolveDefaultRole("owner", true)).toBe("owner");
  });

  it("falls back when the stored role is missing or unknown", () => {
    expect(resolveDefaultRole(undefined, false)).toBe("owner");
    expect(resolveDefaultRole("admin", false)).toBe("owner");
    expect(resolveDefaultRole(undefined, true)).toBe("crew_leader");
  });
});

describe("getRoleLabel (C5 observation O-2)", () => {
  it("shows the account role when there is no project", () => {
    expect(labelFor(user("owner"), null)).toBe("Household Owner");
    expect(labelFor(user("crew_leader"), null)).toBe("Crew Leader");
  });

  it("follows the selected project when there is one", () => {
    expect(labelFor(user("crew_leader"), project("u1"))).toBe("Household Owner");
    expect(labelFor(user("owner"), project("someone-else"))).toBe("Crew Leader");
  });
});
