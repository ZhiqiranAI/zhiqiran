import { createHash } from "node:crypto";

export function computeFileSha256(
  input: string | ArrayBuffer | ArrayBufferView,
) {
  const hash = createHash("sha256");

  if (typeof input === "string") {
    hash.update(input);
  } else if (ArrayBuffer.isView(input)) {
    hash.update(Buffer.from(input.buffer, input.byteOffset, input.byteLength));
  } else {
    hash.update(Buffer.from(input));
  }

  return hash.digest("hex");
}
