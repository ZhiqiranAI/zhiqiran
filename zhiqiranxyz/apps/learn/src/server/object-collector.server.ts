import { randomUUID } from "node:crypto";
import type { LearnDatabase } from "./platform/database.server";
export type CollectionTicket = {
  objectKey: string;
  collectionId?: string;
  state: "deleting" | "deleted";
};
// Dedicated delete identity. Neither Web nor ZIP/converter receives this port.
export function createObjectCollector(
  database: () => Promise<LearnDatabase>,
  remove: (key: string) => Promise<unknown>,
) {
  async function rpc<T>(sql: string, params: unknown[] = []) {
    return (await database()).transaction(
      async (c) => (await c.query<{ data: T }>(sql, params)).rows[0].data,
    );
  }
  return {
    prepare: (key: string) =>
      rpc<CollectionTicket | null>(
        "SELECT public.learn_prepare_object_collection($1,$2) data",
        [key, randomUUID()],
      ),
    async collect(key: string) {
      const ticket = await this.prepare(key);
      if (!ticket) return { state: "retained" };
      if (ticket.state === "deleted") return { state: "deleted" };
      await remove(ticket.objectKey);
      await rpc("SELECT public.learn_finish_object_collection($1,$2) data", [
        ticket.objectKey,
        ticket.collectionId,
      ]);
      return { state: "deleted" };
    },
    async tick() {
      const key = await rpc<string | null>(
        "SELECT public.learn_next_collection() data",
      );
      return key ? this.collect(key) : null;
    },
  };
}
