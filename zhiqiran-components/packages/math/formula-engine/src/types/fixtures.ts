/**
 * formula-engine fixture 元信息。
 */
export interface FormulaEngineFixtureRecord {
  readonly fixtureId: string;
  readonly title: string;
  readonly expression: string;
  readonly expectedStringified: string;
}
