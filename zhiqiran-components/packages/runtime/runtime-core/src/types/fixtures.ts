import type { TeachingActor, TeachingEvent } from "@zhiqiran/protocol";

import type { RuntimeCommandLike } from "./public-types";

/**
 * runtime-core 联调用 fixture 数据描述。
 */
export interface RuntimeCoreFixtureRecord {
  readonly fixtureId: string;
  readonly title: string;
  readonly sceneType: string;
  readonly commandCount: number;
}

export interface RuntimeFixture<TCommand extends RuntimeCommandLike = RuntimeCommandLike> {
  readonly fixtureId: string;
  readonly title: string;
  readonly sceneType: string;
  readonly sessionId: string;
  readonly actor: TeachingActor;
  readonly commands: readonly TCommand[];
}

export interface RuntimeFixtureRunResult<TState> {
  readonly state: TState;
  readonly message: string;
  readonly events: readonly TeachingEvent[];
}
