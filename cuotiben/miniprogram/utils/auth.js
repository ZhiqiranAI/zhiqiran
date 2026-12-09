const config = require("../config");

let loginPromise = null;

function request(options) {
  return new Promise((resolve, reject) => {
    wx.request({
      ...options,
      success: (response) => {
        if (response.statusCode >= 200 && response.statusCode < 300) {
          resolve(response.data.data);
        } else {
          const error = new Error(
            response.data?.error?.message || "网络请求失败",
          );
          error.status = response.statusCode;
          error.code = response.data?.error?.code;
          reject(error);
        }
      },
      fail: () => reject(new Error("无法连接服务器，请检查网络或 API 地址")),
    });
  });
}

function wechatCode() {
  return new Promise((resolve, reject) => {
    wx.login({
      success: (result) =>
        result.code ? resolve(result.code) : reject(new Error("微信登录失败")),
      fail: () => reject(new Error("微信登录失败")),
    });
  });
}

async function login() {
  if (config.AUTH_MODE === "dev") {
    return request({
      url: `${config.API_BASE_URL}/v1/auth/dev`,
      method: "POST",
      data: { openid: config.DEV_OPENID },
    });
  }
  const code = await wechatCode();
  return request({
    url: `${config.API_BASE_URL}/v1/auth/wechat`,
    method: "POST",
    data: { code },
  });
}

function ensureLogin(force = false) {
  let token = wx.getStorageSync("token");
  const storedAuthMode = wx.getStorageSync("authMode");
  if (token && !force && storedAuthMode === config.AUTH_MODE) {
    return Promise.resolve({ token, user: wx.getStorageSync("user") });
  }
  if (token && !force) {
    clearLogin();
    token = "";
  }
  if (loginPromise) return loginPromise;
  loginPromise = login()
    .then((session) => {
      wx.setStorageSync("token", session.token);
      wx.setStorageSync("user", session.user);
      wx.setStorageSync("authMode", config.AUTH_MODE);
      return session;
    })
    .finally(() => {
      loginPromise = null;
    });
  return loginPromise;
}

function clearLogin() {
  wx.removeStorageSync("token");
  wx.removeStorageSync("user");
  wx.removeStorageSync("authMode");
}

module.exports = { ensureLogin, clearLogin };
