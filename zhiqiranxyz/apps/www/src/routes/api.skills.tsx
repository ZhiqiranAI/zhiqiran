import { createFileRoute } from "@tanstack/react-router";

import { discoverAgentSkillCatalog } from "@/core/skill/server";

export const Route = createFileRoute("/api/skills")({
  server: {
    handlers: {
      GET: async () => {
        const skills = await discoverAgentSkillCatalog();

        return Response.json(
          { skills },
          {
            headers: {
              "Cache-Control": "no-store",
            },
          },
        );
      },
    },
  },
} as any);
