import type { LearnDatabase } from "./platform/database.server";

export function sweepMockDelivery(database: LearnDatabase) {
  return database.transaction(async (c) =>
    (await c.query<{ processed: boolean }>("SELECT public.learn_mock_sweep() processed")).rows[0].processed,
  );
}
