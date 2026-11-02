import { useEffect, useRef, useState } from "react";
export function useReviewIO(csrfToken: string) {
  const [blocked, setBlocked] = useState(false),
    [pending, setPending] = useState(false),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    epoch = useRef(0),
    request = useRef<{ url: string; body: string } | null>(null);
  useEffect(
    () => () => {
      epoch.current++;
    },
    [],
  );
  async function read<T>(url: string, options: RequestInit = {}): Promise<T> {
    const generation = epoch.current,
      r = await fetch(url, {
        credentials: "same-origin",
        cache: "no-store",
        ...options,
      });
    if (generation !== epoch.current) throw Error("访问已变化");
    if (r.status === 401 || r.status === 403) {
      epoch.current++;
      setBlocked(true);
      throw Error("当前访问已停止，旧内容已遮蔽");
    }
    let b: { data: T };
    try {
      b = await r.json();
    } catch {
      throw Error("结果未确认，请查询服务器记录");
    }
    if (!r.ok)
      throw Object.assign(
        Error(
          r.status === 409
            ? "记录或条件已变化，请先查询并手动核对；本页填写保留。"
            : r.status === 400
              ? "请求被拒绝，请核对范围、证据和必填字段。"
              : "结果未确认，请查询服务器记录；不会自动重发。",
        ),
        { status: r.status },
      );
    return b.data;
  }
  async function transmit() {
    if (!request.current) throw Error("没有待确认请求");
    const q = request.current;
    try {
      const r = await read<Record<string, string | number | boolean>>(q.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: q.body,
      });
      request.current = null;
      setPending(false);
      return r;
    } catch (e) {
      if ([400, 409].includes((e as { status?: number }).status ?? 0)) {
        request.current = null;
        setPending(false);
      } else setPending(true);
      throw e;
    }
  }
  async function write(url: string, body: object) {
    if (request.current) throw Error("先查询并确认上一请求");
    request.current = { url, body: JSON.stringify(body) };
    return transmit();
  }
  async function act(action: () => Promise<unknown>) {
    setBusy(true);
    setNotice("");
    try {
      await action();
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return {
    blocked,
    pending,
    notice,
    setNotice,
    busy,
    read,
    write,
    retry: transmit,
    act,
  };
}
