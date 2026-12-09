const config = require("../config");
const { clearLogin, ensureLogin } = require("./auth");

async function request(path, options = {}, retry = true) {
  const session = await ensureLogin();
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${config.API_BASE_URL}${path}`,
      method: options.method || "GET",
      data: options.data,
      header: {
        Authorization: `Bearer ${session.token}`,
        "Content-Type": "application/json",
      },
      success: async (response) => {
        if (response.statusCode >= 200 && response.statusCode < 300) {
          resolve(response.data.data);
          return;
        }
        if (response.statusCode === 401 && retry) {
          clearLogin();
          try {
            await ensureLogin(true);
            resolve(request(path, options, false));
            return;
          } catch (error) {
            reject(error);
            return;
          }
        }
        const error = new Error(
          response.data?.error?.message || "请求失败，请稍后重试",
        );
        error.code = response.data?.error?.code;
        error.status = response.statusCode;
        reject(error);
      },
      fail: () => reject(new Error("无法连接服务器，请检查网络或 API 地址")),
    });
  });
}

async function downloadImage(questionId) {
  const session = await ensureLogin();
  return new Promise((resolve, reject) => {
    wx.downloadFile({
      url: `${config.API_BASE_URL}/v1/questions/${questionId}/image`,
      header: { Authorization: `Bearer ${session.token}` },
      success: (response) => {
        if (response.statusCode === 200) resolve(response.tempFilePath);
        else reject(new Error("原图加载失败"));
      },
      fail: () => reject(new Error("原图加载失败")),
    });
  });
}

function showError(error) {
  wx.showToast({
    title: error.message || "操作失败",
    icon: "none",
    duration: 3000,
  });
}

module.exports = { request, downloadImage, showError };
