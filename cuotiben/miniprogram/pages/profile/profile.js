const config = require("../../config");
const { request, showError } = require("../../utils/api");
const { clearLogin, ensureLogin } = require("../../utils/auth");

Page({
  data: {
    user: null,
    stats: {
      total: 0,
      newCount: 0,
      learningCount: 0,
      masteredCount: 0,
      practicedToday: 0,
    },
    health: null,
    apiLabel: "",
    refreshing: false,
    showPhoneRegistration: false,
    phoneRequired: true,
  },
  onShow() {
    Promise.resolve(getApp().ready).then(() => this.syncPhoneRegistration());
    this.loadData();
  },
  syncPhoneRegistration() {
    const user = wx.getStorageSync("user");
    this.setData({
      user,
      showPhoneRegistration: !user?.phoneNumber,
      phoneRequired: !user?.phoneNumber,
    });
  },
  async loadData() {
    const user = wx.getStorageSync("user");
    this.setData({
      user,
      apiLabel: config.API_BASE_URL,
      showPhoneRegistration: !user?.phoneNumber,
      phoneRequired: !user?.phoneNumber,
    });
    try {
      const stats = await request("/v1/stats");
      this.setData({ stats, health: { status: "已连接" } });
    } catch (error) {
      this.setData({ health: { status: "未连接" } });
      showError(error);
    }
  },
  changePhone() {
    this.setData({ showPhoneRegistration: true, phoneRequired: false });
  },
  onPhoneComplete(event) {
    this.setData({
      user: event.detail.user,
      showPhoneRegistration: false,
      phoneRequired: false,
    });
  },
  closePhoneRegistration() {
    this.setData({ showPhoneRegistration: false });
  },
  async refreshLogin() {
    this.setData({ refreshing: true });
    clearLogin();
    try {
      const session = await ensureLogin(true);
      wx.setStorageSync("user", session.user);
      this.setData({ user: session.user });
      await this.loadData();
      wx.showToast({ title: "登录已刷新", icon: "success" });
    } catch (error) {
      showError(error);
    } finally {
      this.setData({ refreshing: false });
    }
  },
});
