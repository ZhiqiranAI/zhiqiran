import { randomUUID } from "node:crypto";

import type { AppRequestIdentity } from "#/lib/contracts/auth";
import { recordAuditEvent } from "#/server/core/audit";
import type { SseEvent } from "#/server/core/sse";
import { listZhiqiwenSessions } from "#/server/modules/zhiqiwen/repository";
import type { ZhiqiwenAskStreamRequest } from "#/server/modules/zhiqiwen/schemas";

export async function getZhiqiwenSessionList(identity: AppRequestIdentity) {
  return listZhiqiwenSessions(identity.userId ?? "");
}

export async function* streamZhiqiwenAsk(input: {
  requestId: string;
  identity: AppRequestIdentity;
  payload: ZhiqiwenAskStreamRequest;
}): AsyncGenerator<SseEvent> {
  const sessionId = input.payload.sessionId ?? randomUUID();
  const responseId = randomUUID();

  await recordAuditEvent({
    requestId: input.requestId,
    userId: input.identity.userId,
    bizModule: "zhiqiwen.ask",
    action: "stream_demo",
    payload: {
      sessionId,
      taskType: input.payload.taskType,
    },
  });

  yield {
    event: "meta",
    data: {
      sessionId,
      responseId,
      taskType: input.payload.taskType,
    },
  };

  yield {
    event: "block_complete",
    data: {
      responseId,
      block: {
        id: randomUUID(),
        blockType: "method_summary",
        blockOrder: 1,
        title: "统一后端骨架已就绪",
        content: {
          summary:
            "当前为示例流式实现，后续可替换为真实的知其文结构化问答链路。",
        },
      },
    },
  };

  yield {
    event: "done",
    data: {
      responseId,
    },
  };
}
