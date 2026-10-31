import { createFileRoute } from "@tanstack/react-router";
import { retiredSkillLaunchResponse } from "@/core/skill/server";
export const Route = createFileRoute("/api/skills/launch")({
  server: {
    handlers: {
      GET: retiredSkillLaunchResponse,
      POST: retiredSkillLaunchResponse,
      PUT: retiredSkillLaunchResponse,
      DELETE: retiredSkillLaunchResponse,
    },
  },
} as any);
