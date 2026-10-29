// Device-only locators and self-check digests. Never persist a DTO, text, cookie or privilege.
export const positionKey = (scope: string, kind: string) =>
  "zhiqiran.reading.v1." + kind + "." + encodeURIComponent(scope);
export function readLocator(
  storage: Pick<Storage, "getItem">,
  key: string,
  allowed: string[],
) {
  try {
    const value = JSON.parse(storage.getItem(key) ?? "null");
    return typeof value?.anchor === "string" && allowed.includes(value.anchor)
      ? value.anchor
      : null;
  } catch {
    return null;
  }
}
export function writeLocator(
  storage: Pick<Storage, "setItem">,
  key: string,
  anchor: string,
) {
  try {
    storage.setItem(key, JSON.stringify({ anchor }));
  } catch {}
}
export function readSelfCheck(
  storage: Pick<Storage, "getItem">,
  key: string,
  digest: string,
) {
  try {
    return JSON.parse(storage.getItem(key) ?? "null")?.digest === digest;
  } catch {
    return false;
  }
}
export function writeSelfCheck(
  storage: Pick<Storage, "setItem" | "removeItem">,
  key: string,
  digest: string,
  checked: boolean,
) {
  try {
    if (checked) storage.setItem(key, JSON.stringify({ digest }));
    else storage.removeItem(key);
  } catch {}
}
