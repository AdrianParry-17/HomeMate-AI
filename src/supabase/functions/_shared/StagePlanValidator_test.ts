import { assertEquals, assertThrows } from "@std/assert";
import { AIUnavailableError } from "./errors.ts";
import { StagePlanValidator } from "./StagePlanValidator.ts";

const v = new StagePlanValidator();

const stage = (name: string, start: string, end: string, tasks: unknown = ["Task A", "Task B"]) => ({
  name,
  planned_start_date: start,
  planned_end_date: end,
  key_tasks: tasks,
});

Deno.test("turns valid AI output into StageDraft[] in order", () => {
  const drafts = v.validate({
    stages: [
      stage(" Site preparation ", "2027-01-04", "2027-01-10"),
      stage("Foundation", "2027-01-11", "2027-02-05", ["Excavate", 42, "", "Pour footing"]),
    ],
  });
  assertEquals(drafts, [
    {
      tempId: "ai-1",
      name: "Site preparation",
      sequenceOrder: 1,
      plannedStartDate: "2027-01-04",
      plannedEndDate: "2027-01-10",
      keyTasks: ["Task A", "Task B"],
    },
    {
      tempId: "ai-2",
      name: "Foundation",
      sequenceOrder: 2,
      plannedStartDate: "2027-01-11",
      plannedEndDate: "2027-02-05",
      keyTasks: ["Excavate", "Pour footing"], // non-text and empty tasks dropped
    },
  ]);
});

Deno.test("rejects malformed plans as an AI failure, never as a broken draft (R03)", () => {
  const bad: unknown[] = [
    null,
    {},
    { stages: [] },
    { stages: Array.from({ length: 21 }, () => stage("S", "2027-01-01", "2027-01-02")) },
    { stages: [stage("", "2027-01-01", "2027-01-02")] },
    { stages: [stage("x".repeat(121), "2027-01-01", "2027-01-02")] },
    { stages: [stage("S", "04/01/2027", "2027-01-10")] },
    { stages: [stage("S", "2027-02-30", "2027-03-01")] },
    { stages: [stage("S", "2027-01-10", "2027-01-04")] }, // BR-07: end before start
    { stages: [stage("A", "2027-02-01", "2027-03-01"), stage("B", "2027-01-15", "2027-02-10")] }, // out of order
  ];
  for (const raw of bad) {
    assertThrows(() => v.validate(raw), AIUnavailableError, undefined, JSON.stringify(raw)?.slice(0, 60));
  }
});

Deno.test("allows overlapping stages for parallel work", () => {
  const drafts = v.validate({
    stages: [
      stage("Brickwork", "2027-03-01", "2027-04-30"),
      stage("MEP rough-in", "2027-04-01", "2027-05-15"),
    ],
  });
  assertEquals(drafts.map((d) => d.name), ["Brickwork", "MEP rough-in"]);
});
