export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function sendJson(response, status, data) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(data));
}

export function sendData(response, data) {
  sendJson(response, 200, { data });
}

export async function readJson(request, limit) {
  const contentType = request.headers["content-type"] || "";
  if (
    !contentType &&
    !request.headers["transfer-encoding"] &&
    (!request.headers["content-length"] ||
      request.headers["content-length"] === "0")
  ) {
    return {};
  }
  if (!contentType.toLowerCase().startsWith("application/json")) {
    throw new HttpError(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "请求体必须使用 JSON 格式",
    );
  }

  const declaredLength = Number(request.headers["content-length"] || 0);
  if (declaredLength > limit) {
    throw new HttpError(413, "PAYLOAD_TOO_LARGE", "图片或文字内容过大");
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) {
      throw new HttpError(413, "PAYLOAD_TOO_LARGE", "图片或文字内容过大");
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  } catch {
    throw new HttpError(400, "INVALID_JSON", "JSON 请求体格式不正确");
  }
}

export function requiredString(value, name, maxLength) {
  if (typeof value !== "string" || !value.trim()) {
    throw new HttpError(400, "INVALID_INPUT", `${name}不能为空`);
  }
  return value.trim().slice(0, maxLength);
}

export function optionalString(value, name, maxLength) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") {
    throw new HttpError(400, "INVALID_INPUT", `${name}格式不正确`);
  }
  return value.trim().slice(0, maxLength);
}

export function uuid(value) {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  ) {
    throw new HttpError(400, "INVALID_ID", "资源 ID 格式不正确");
  }
  return value;
}
