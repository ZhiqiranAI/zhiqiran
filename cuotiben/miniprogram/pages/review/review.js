const { request, showError } = require("../../utils/api");
const { decorateQuestion } = require("../../utils/format");

Page({
  data: {
    items: [],
    current: null,
    showAnswer: false,
    loading: true,
    submitting: false,
    showPhoneRegistration: false,
  },
  onShow() {
    Promise.resolve(getApp().ready).then(() => this.syncPhoneRegistration());
    this.loadData();
  },
  syncPhoneRegistration() {
    this.setData({
      showPhoneRegistration: !wx.getStorageSync("user")?.phoneNumber,
    });
  },
  onPhoneComplete() {
    this.setData({ showPhoneRegistration: false });
  },
  onPullDownRefresh() {
    this.loadData().finally(() => wx.stopPullDownRefresh());
  },
  async loadData() {
    this.setData({ loading: true });
    try {
      const result = await request("/v1/reviews/today");
      const items = result.items.map(decorateQuestion);
      this.setData({ items, current: null, showAnswer: false, loading: false });
    } catch (error) {
      this.setData({ loading: false });
      showError(error);
    }
  },
  startReview(event) {
    const item = this.data.items.find(
      (question) => question.id === event.currentTarget.dataset.id,
    );
    this.setData({ current: item, showAnswer: false });
  },
  revealAnswer() {
    this.setData({ showAnswer: true });
  },
  cancelReview() {
    this.setData({ current: null, showAnswer: false });
  },
  async submitReview(event) {
    const remembered = event.currentTarget.dataset.remembered === true;
    this.setData({ submitting: true });
    try {
      await request(`/v1/questions/${this.data.current.id}/review`, {
        method: "POST",
        data: { remembered },
      });
      wx.showToast({
        title: remembered ? "已更新复习计划" : "稍后继续巩固",
        icon: "none",
      });
      await this.loadData();
    } catch (error) {
      showError(error);
    } finally {
      this.setData({ submitting: false });
    }
  },
  goDetail(event) {
    wx.navigateTo({
      url: `/pages/detail/detail?id=${event.currentTarget.dataset.id}`,
    });
  },
});
