import { randomUUID } from "node:crypto";

import type { AppRequestIdentity } from "#/lib/contracts/auth";
import { recordAuditEvent } from "#/server/core/audit";
import type { SseEvent } from "#/server/core/sse";
import { listZhiqishuSessions } from "#/server/modules/zhiqishu/repository";
import type { ZhiqishuAskStreamRequest } from "#/server/modules/zhiqishu/schemas";

export async function getZhiqishuSessionList(identity: AppRequestIdentity) {
  return listZhiqishuSessions(identity.userId ?? "");
}

export async function* streamZhiqishuAsk(input: {
  requestId: string;
  identity: AppRequestIdentity;
  payload: ZhiqishuAskStreamRequest;
}): AsyncGenerator<SseEvent> {
  const sessionId = input.payload.sessionId ?? randomUUID();
  const responseId = randomUUID();

  await recordAuditEvent({
    requestId: input.requestId,
    userId: input.identity.userId,
    bizModule: "zhiqishu.ask",
    action: "stream_demo",
    payload: {
      sessionId,
      mode: input.payload.mode,
    },
  });

  yield {
    event: "session.created",
    data: { sessionId },
  };

  yield {
    event: "message.accepted",
    data: {
      sessionId,
      responseId,
      question: input.payload.question,
    },
  };

  yield {
    event: "block.completed",
    data: {
      responseId,
      block: {
        id: randomUUID(),
        blockType: "summary",
        blockOrder: 1,
        title: "统一后端骨架已就绪",
        content: {
          summary: "当前为示例流式实现，后续可替换为真实的知其数问答编排链路。",
        },
        status: "completed",
      },
    },
  };

  yield {
    event: "response.completed",
    data: {
      responseId,
      stats: {
        blockCount: 1,
      },
    },
  };
}
