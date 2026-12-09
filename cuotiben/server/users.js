import { query } from "./db.js";
import { HttpError } from "./http.js";
import { fetchWechatPhoneNumber } from "./wechat.js";

const userFields =
  "id, nickname, phone_number, phone_source, phone_confirmed_at, created_at";

export function maskPhoneNumber(phoneNumber) {
  if (!phoneNumber) return "";
  if (phoneNumber.length < 8) {
    return `${phoneNumber.slice(0, 2)}****${phoneNumber.slice(-1)}`;
  }
  return `${phoneNumber.slice(0, 3)}****${phoneNumber.slice(-4)}`;
}

export function serializeUser(row) {
  return {
    id: row.id,
    nickname: row.nickname,
    phoneNumber: maskPhoneNumber(row.phone_number),
    phoneSource: row.phone_source,
    phoneConfirmedAt: row.phone_confirmed_at,
  };
}

export function normalizePhoneNumber(value) {
  if (typeof value !== "string") {
    throw new HttpError(400, "INVALID_PHONE", "手机号格式不正确");
  }
  const phoneNumber = value.trim().replace(/[\s-]/g, "");
  if (!/^\+?\d{5,15}$/.test(phoneNumber)) {
    throw new HttpError(
      400,
      "INVALID_PHONE",
      "请输入 5 至 15 位数字，可包含国际区号",
    );
  }
  return phoneNumber;
}

export async function getCurrentUser(userId) {
  const result = await query(`SELECT ${userFields} FROM users WHERE id = $1`, [
    userId,
  ]);
  if (!result.rows[0]) throw new HttpError(404, "USER_NOT_FOUND", "用户不存在");
  return serializeUser(result.rows[0]);
}

async function savePhoneNumber(userId, phoneNumber, source) {
  const result = await query(
    `UPDATE users SET phone_number = $2, phone_source = $3, phone_confirmed_at = NOW()
     WHERE id = $1 RETURNING ${userFields}`,
    [userId, phoneNumber, source],
  );
  if (!result.rows[0]) throw new HttpError(404, "USER_NOT_FOUND", "用户不存在");
  return serializeUser(result.rows[0]);
}

export async function bindManualPhoneNumber(userId, value) {
  return savePhoneNumber(userId, normalizePhoneNumber(value), "manual");
}

export async function bindWechatPhoneNumber(userId, code) {
  const phoneNumber = await fetchWechatPhoneNumber(code);
  return savePhoneNumber(userId, normalizePhoneNumber(phoneNumber), "wechat");
}
