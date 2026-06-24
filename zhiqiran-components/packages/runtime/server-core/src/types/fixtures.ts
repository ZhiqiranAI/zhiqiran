/**
 * server-core 回放 fixture 元信息。
 */
export interface ServerCoreFixtureRecord {
  readonly fixtureId: string;
  readonly title: string;
  readonly sessionId: string;
  readonly eventCount: number;
}
