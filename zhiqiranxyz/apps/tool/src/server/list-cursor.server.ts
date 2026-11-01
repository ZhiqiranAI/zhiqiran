import { fail } from "@zhiqiranxyz/ai-execution";
import { validId } from "../../../../packages/prompt-optimizer-adapter/src/contracts.server";
export function decodeCursor(value?: string) {
  if (!value)
    return {
      time: Number.MAX_SAFE_INTEGER,
      id: "zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz",
    };
  try {
    if (value.length > 300 || !/^[A-Za-z0-9_-]+$/.test(value)) throw Error();
    const v = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    if (
      Object.keys(v).sort().join() !== "id,time" ||
      !validId(v.id) ||
      !Number.isSafeInteger(v.time) ||
      v.time < 0
    )
      throw Error();
    return v as { time: number; id: string };
  } catch {
    return fail("INVALID_LIST_CURSOR", 400);
  }
}
export const encodeCursor = (time: number, id: string) =>
  Buffer.from(JSON.stringify({ time, id })).toString("base64url");
