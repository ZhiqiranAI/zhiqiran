import { createFileRoute } from "@tanstack/react-router";

import { executeAgentSkillLaunch } from "@/core/skill/server";

export const Route = createFileRoute("/api/skills/launch")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        try {
          const contentType = request.headers.get("content-type") ?? "";
          const body = contentType.includes("application/json")
            ? await request.json()
            : {};
          const skillId =
            body &&
            typeof body === "object" &&
            typeof (body as { skillId?: unknown }).skillId === "string"
              ? (body as { skillId: string }).skillId.trim()
              : "";
          const input =
            body &&
            typeof body === "object" &&
            (body as { input?: unknown }).input &&
            typeof (body as { input?: unknown }).input === "object" &&
            !Array.isArray((body as { input?: unknown }).input)
              ? ((body as { input: Record<string, unknown> }).input ?? {})
              : {};

          if (!skillId) {
            throw new Error("skillId 不能为空");
          }

          const result = await executeAgentSkillLaunch({
            skillId,
            input,
          });

          return Response.json(result, {
            headers: {
              "Cache-Control": "no-store",
            },
          });
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "兼容 Skill 调用失败。";

          return Response.json(
            {
              message,
            },
            {
              status: message.includes("未找到兼容 Skill") ? 404 : 400,
              headers: {
                "Cache-Control": "no-store",
              },
            },
          );
        }
      },
    },
  },
} as any);
