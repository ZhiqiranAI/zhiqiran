import { loadPlan, validateLoadPlan, schedule } from "./l1-load-plan.mjs";
if (process.argv.length !== 2) throw Error("PLAN_ONLY_NO_TARGET_ARGUMENTS");
console.log(
  JSON.stringify({
    ...validateLoadPlan(loadPlan),
    plannedEvents: schedule().length,
    executedEvents: 0,
    plan: loadPlan,
  }),
);
