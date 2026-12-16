import { describe, expect, it } from "vitest";
import { Project, ProjectMember, UserProfile } from "../types/domain";
import { resolveProjectAccess } from "./permissions";

const OWNER: UserProfile = {
  id: "owner-1",
  email: "owner1@test.local",
  fullName: "Owner One",
  emailVerified: true,
  defaultRole: "owner",
};

const CREW_USER: UserProfile = {
  id: "crew-1",
  email: "crew1@test.local",
  fullName: "Crew One",
  emailVerified: true,
  defaultRole: "crew_leader",
};

const PROJECT: Project = {
  id: "p1",
  ownerId: "owner-1",
  name: "P1",
  projectType: "new_build",
  startDate: "2026-12-01",
  status: "active",
  totalPlannedBudget: 20_000_000,
  categories: [],
  stages: [],
};

describe("Role-Based Access Decision Table (TC-ACC-06 rules R1–R7)", () => {
  it("grants R1 full access to the project owner", () => {
    const res = resolveProjectAccess(OWNER, PROJECT, []);
    expect(res.ruleCode).toBe("R1");
    expect(res.canReadWriteFinancialsAndAI).toBe(true);
    expect(res.canManageStagesAndMembers).toBe(true);
    expect(res.allowedTabs).toEqual([
      "dashboard",
      "expenses",
      "schedule",
      "attendance",
      "assistant",
    ]);
  });

  it("enforces R2–R5 crew leader tab and financial isolation", () => {
    const baseMember: ProjectMember = {
      id: "m1",
      projectId: "p1",
      userId: "crew-1",
      invitedEmail: "crew1@test.local",
      invitedName: "Crew One",
      status: "active",
      canRecordAttendance: true,
      canUpdateAssignedStages: true,
      assignedStageIds: ["s2"],
      invitedAt: "2026-12-01",
    };

    const r2 = resolveProjectAccess(CREW_USER, PROJECT, [baseMember]);
    expect(r2.ruleCode).toBe("R2");
    expect(r2.canReadWriteFinancialsAndAI).toBe(false);
    expect(r2.allowedTabs).toEqual(["dashboard", "schedule", "attendance"]);

    const r3 = resolveProjectAccess(CREW_USER, PROJECT, [
      { ...baseMember, canUpdateAssignedStages: false },
    ]);
    expect(r3.ruleCode).toBe("R3");
    expect(r3.allowedTabs).toEqual(["dashboard", "attendance"]);

    const r4 = resolveProjectAccess(CREW_USER, PROJECT, [
      { ...baseMember, canRecordAttendance: false },
    ]);
    expect(r4.ruleCode).toBe("R4");
    expect(r4.allowedTabs).toEqual(["dashboard", "schedule"]);

    const r5 = resolveProjectAccess(CREW_USER, PROJECT, [
      {
        ...baseMember,
        canRecordAttendance: false,
        canUpdateAssignedStages: false,
      },
    ]);
    expect(r5.ruleCode).toBe("R5");
    expect(r5.allowedTabs).toEqual(["dashboard"]);
  });

  it("denies R6 outsiders/revoked members and R7 unauthenticated users", () => {
    const r6 = resolveProjectAccess(CREW_USER, PROJECT, []);
    expect(r6.ruleCode).toBe("R6");
    expect(r6.allowedTabs).toEqual([]);

    const r7 = resolveProjectAccess(null, PROJECT, []);
    expect(r7.ruleCode).toBe("R7");
    expect(r7.allowedTabs).toEqual([]);
  });
});
