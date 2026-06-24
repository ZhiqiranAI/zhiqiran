/**
 * ai-gateway fixture 元信息。
 */
export interface AiGatewayFixtureRecord {
  readonly fixtureId: string;
  readonly title: string;
  readonly sceneType: string;
  readonly expectedAllowed: boolean;
}
