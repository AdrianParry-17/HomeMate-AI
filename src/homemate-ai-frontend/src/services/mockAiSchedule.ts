import { AiStagePlanInput, StageDraft } from "../types/domain";
import { addDaysIso, getTodayHoChiMinhIso, parseFlexibleDateToIso } from "../utils/dates";

export const AI_SCHEDULE_DISCLAIMER =
  "AI-generated stage plan is an editable draft only and does not constitute structural or engineering advice. Verify key details with a licensed engineer before confirming.";

export function generateMockStageDraft(input: AiStagePlanInput): StageDraft[] {
  const baseStart =
    parseFlexibleDateToIso(input.startDate) ?? getTodayHoChiMinhIso();
  const floors = Math.max(1, input.floorCount ?? 2);

  if (input.projectType === "renovation") {
    const defs = [
      {
        name: "Demolition & Site Clearing",
        days: 7,
        keyTasks: [
          "Protect retained fixtures and neighbouring walls",
          "Strip damaged plaster and non-structural partitions",
          "Clear debris and inspect existing slab/beams",
        ],
      },
      {
        name: "Structural Repair & Masonry",
        days: 10 + floors * 2,
        keyTasks: [
          "Patch cracks and reinforce load points",
          "Build updated brick partitions and lintels",
        ],
      },
      {
        name: "MEP Rough-in & Waterproofing",
        days: 10,
        keyTasks: [
          "Re-route concealed electrical conduits and plumbing",
          "Apply two-coat waterproofing in wet areas and test flood",
        ],
      },
      {
        name: "Plastering, Tiling & Painting",
        days: 14,
        keyTasks: [
          "Skim-coat walls and install floor/wall tiles",
          "Apply primer and two finish paint coats",
        ],
      },
      {
        name: "Fixtures Installation & Handover",
        days: 7,
        keyTasks: [
          "Install lighting, sanitary ware, and cabinetry",
          "Final walkthrough and punch-list sign-off",
        ],
      },
    ];

    let cursor = baseStart;
    return defs.map((item, idx) => {
      const start = cursor;
      const end = addDaysIso(start, item.days - 1);
      cursor = addDaysIso(end, 1);
      return {
        tempId: `draft-${Date.now()}-${idx + 1}`,
        name: item.name,
        sequenceOrder: idx + 1,
        plannedStartDate: start,
        plannedEndDate: end,
        keyTasks: item.keyTasks,
      };
    });
  }

  const defs = [
    {
      name: "Site Preparation & Excavation",
      days: 8,
      keyTasks: [
        "Set boundary markers and temporary power/water",
        "Excavate foundation trenches to target depth",
      ],
    },
    {
      name: "Foundation & Substructure",
      days: 12 + floors * 2,
      keyTasks: [
        "Pour lean concrete and tie footing rebar",
        "Cast footings, ground beams, and curing",
      ],
    },
    {
      name: `Structural Framing (${floors} ${floors === 1 ? "Floor" : "Floors"})`,
      days: 14 * floors,
      keyTasks: [
        "Erect column/beam formwork and rebar",
        "Pour floor slabs and build exterior/interior brick walls",
      ],
    },
    {
      name: "Electrical, Plumbing & Waterproofing",
      days: 14,
      keyTasks: [
        "Chase walls and lay concealed MEP lines",
        "Waterproof bathrooms, balconies, and roof slab",
      ],
    },
    {
      name: "Finishing & Final Handover",
      days: 18,
      keyTasks: [
        "Plastering, tiling, painting, and doors/windows",
        "Test electrical/plumbing systems and clean site",
      ],
    },
  ];

  let cursor = baseStart;
  return defs.map((item, idx) => {
    const start = cursor;
    const end = addDaysIso(start, item.days - 1);
    cursor = addDaysIso(end, 1);
    return {
      tempId: `draft-${Date.now()}-${idx + 1}`,
      name: item.name,
      sequenceOrder: idx + 1,
      plannedStartDate: start,
      plannedEndDate: end,
      keyTasks: item.keyTasks,
    };
  });
}