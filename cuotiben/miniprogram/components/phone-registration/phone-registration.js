const { request } = require("../../utils/api");

function phoneAuthorizationError(detail) {
  const errMsg = detail.errMsg || "";
  const errno = Number(detail.errno || 0);
  if (/cancel|user deny/i.test(errMsg)) {
    return "你已取消手机号授权，可重新授权或手工输入";
  }
  if (errno === 1400001) {
    return "微信手机号体验额度已用完，请在微信公众平台购买资源包，或手工输入手机号";
  }
  if (
    errno === 104 ||
    errno === 112 ||
    /privacy|scope.*not.*declared/i.test(errMsg)
  ) {
    return "请先在小程序后台的用户隐私保护指引中声明手机号，审核通过后重启开发者工具再试";
  }
  if (errno === 102 || /no permission/i.test(errMsg)) {
    return "当前小程序未开通手机号验证能力，请确认非个人主体且已完成微信认证，或手工输入手机号";
  }
  if (/getPhoneNumber:ok/i.test(errMsg)) {
    return "当前微信基础库未返回授权码，请升级微信和开发者工具后重试";
  }
  return `微信手机号授权失败${errno ? `（错误码 ${errno}）` : ""}，请重试或手工输入`;
}

Component({
  properties: {
    visible: { type: Boolean, value: false },
    required: { type: Boolean, value: true },
  },
  data: {
    manualPhone: "",
    submitting: false,
    errorMessage: "",
  },
  methods: {
    noop() {},
    onManualInput(event) {
      this.setData({ manualPhone: event.detail.value, errorMessage: "" });
    },
    async onWechatPhone(event) {
      if (!event.detail.code) {
        const errMsg = event.detail.errMsg || "";
        const errno = Number(event.detail.errno || 0);
        console.warn("WeChat phone authorization failed:", { errno, errMsg });
        this.setData({ errorMessage: phoneAuthorizationError(event.detail) });
        return;
      }
      await this.bindPhone("/v1/users/me/phone/wechat", {
        code: event.detail.code,
      });
    },
    async submitManual() {
      if (!this.data.manualPhone.trim()) {
        this.setData({ errorMessage: "请输入需要绑定的手机号" });
        return;
      }
      await this.bindPhone("/v1/users/me/phone", {
        phoneNumber: this.data.manualPhone,
      });
    },
    async bindPhone(url, data) {
      if (this.data.submitting) return;
      this.setData({ submitting: true, errorMessage: "" });
      wx.showLoading({ title: "正在绑定", mask: true });
      try {
        const user = await request(url, { method: "POST", data });
        wx.setStorageSync("user", user);
        getApp().globalData.user = user;
        this.setData({ manualPhone: "" });
        this.triggerEvent("complete", { user });
      } catch (error) {
        this.setData({
          errorMessage: error.message || "手机号绑定失败，请重试",
        });
      } finally {
        wx.hideLoading();
        this.setData({ submitting: false });
      }
    },
    close() {
      if (!this.data.required && !this.data.submitting)
        this.triggerEvent("close");
    },
  },
});
