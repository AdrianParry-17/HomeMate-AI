import {
  BudgetCategory,
  Project,
  ProjectMember,
  UserProfile,
} from "../types/domain";

export function createDefaultCategories(
  projectId: string,
  amounts?: Partial<Record<BudgetCategory["name"], number>>
): BudgetCategory[] {
  return [
    {
      id: `${projectId}-cat-1`,
      projectId,
      name: "Rough Construction",
      plannedAmount: amounts?.["Rough Construction"] ?? 0,
    },
    {
      id: `${projectId}-cat-2`,
      projectId,
      name: "Finishing",
      plannedAmount: amounts?.Finishing ?? 0,
    },
    {
      id: `${projectId}-cat-3`,
      projectId,
      name: "Labour",
      plannedAmount: amounts?.Labour ?? 0,
    },
    {
      id: `${projectId}-cat-4`,
      projectId,
      name: "Contingency",
      plannedAmount: amounts?.Contingency ?? 0,
    },
  ];
}

export const SEED_USERS: UserProfile[] = [
  {
    id: "user-owner-1",
    email: "owner1@test.local",
    phone: "0901000001",
    fullName: "Alex Lawson",
    password: "Password@123",
    emailVerified: true,
    defaultRole: "owner",
  },
  {
    id: "user-owner-2",
    email: "owner2@test.local",
    phone: "0901000002",
    fullName: "David Tran",
    password: "Password@123",
    emailVerified: true,
    defaultRole: "owner",
  },
  {
    id: "user-owner-3",
    email: "owner3@test.local",
    phone: "0901000003",
    fullName: "Minh Le",
    password: "Password@123",
    emailVerified: true,
    defaultRole: "owner",
  },
  {
    id: "user-crew-1",
    email: "crew1@test.local",
    phone: "0902000001",
    fullName: "Huỳnh Minh Hùng",
    password: "Password@123",
    emailVerified: true,
    defaultRole: "crew_leader",
  },
  {
    id: "user-crew-2",
    email: "crew2@test.local",
    phone: "0902000002",
    fullName: "Trần Quốc Bảo",
    password: "Password@123",
    emailVerified: true,
    defaultRole: "crew_leader",
  },
];

export const SEED_PROJECTS: Project[] = [
  {
    id: "P1",
    ownerId: "user-owner-1",
    name: "Thu Duc 3-floor house",
    projectType: "new_build",
    floorCount: 3,
    floorAreaM2: 180,
    startDate: "2026-11-02",
    status: "active",
    totalPlannedBudget: 500_000_000,
    categories: createDefaultCategories("P1", {
      "Rough Construction": 250_000_000,
      Finishing: 120_000_000,
      Labour: 100_000_000,
      Contingency: 30_000_000,
    }),
    stages: [
      { id: "S1", name: "Site Preparation & Excavation", sequenceOrder: 1, status: "completed" },
      { id: "S2", name: "Foundation & Basement", sequenceOrder: 2, status: "in_progress" },
      { id: "S3", name: "Structural Framing", sequenceOrder: 3, status: "not_started" },
      { id: "S4", name: "Electrical & Plumbing", sequenceOrder: 4, status: "not_started" },
      { id: "S5", name: "Finishing & Handover", sequenceOrder: 5, status: "not_started" },
    ],
  },
  {
    id: "P3",
    ownerId: "user-owner-1",
    name: "Go Vap renovation",
    projectType: "renovation",
    floorCount: 2,
    floorAreaM2: 125.5,
    startDate: "2026-10-15",
    status: "active",
    totalPlannedBudget: 1_850_000_000,
    categories: createDefaultCategories("P3", {
      "Rough Construction": 800_000_000,
      Finishing: 550_000_000,
      Labour: 350_000_000,
      Contingency: 150_000_000,
    }),
    stages: [
      { id: "P3-S1", name: "Demolition & Clearing", sequenceOrder: 1, status: "completed" },
      { id: "P3-S2", name: "Reinforcement & Masonry", sequenceOrder: 2, status: "in_progress" },
    ],
  },
  {
    id: "P2",
    ownerId: "user-owner-2",
    name: "Binh Thanh townhouse",
    projectType: "new_build",
    floorCount: 4,
    floorAreaM2: 240,
    startDate: "2026-09-20",
    status: "active",
    totalPlannedBudget: 2_740_000_000,
    categories: createDefaultCategories("P2", {
      "Rough Construction": 1_200_000_000,
      Finishing: 840_000_000,
      Labour: 500_000_000,
      Contingency: 200_000_000,
    }),
    stages: [
      { id: "P2-S1", name: "Foundation & Piling", sequenceOrder: 1, status: "completed" },
      { id: "P2-S2", name: "Superstructure & Slabs", sequenceOrder: 2, status: "in_progress" },
    ],
  },
];

export const SEED_MEMBERSHIPS: ProjectMember[] = [
  {
    id: "mem-1",
    projectId: "P1",
    userId: "user-crew-1",
    invitedEmail: "crew1@test.local",
    invitedName: "Huỳnh Minh Hùng",
    status: "active",
    canRecordAttendance: true,
    canUpdateAssignedStages: true,
    assignedStageIds: ["S2"],
    invitedAt: "2026-11-01",
  },
];