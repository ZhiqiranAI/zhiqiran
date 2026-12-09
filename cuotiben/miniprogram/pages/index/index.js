const { request, showError } = require("../../utils/api");
const { decorateQuestion, subjects } = require("../../utils/format");

Page({
  data: {
    stats: {
      total: 0,
      newCount: 0,
      learningCount: 0,
      masteredCount: 0,
      dueCount: 0,
    },
    items: [],
    loading: true,
    search: "",
    subjects: ["全部学科", ...subjects],
    subjectIndex: 0,
    masteryOptions: ["全部状态", "待巩固", "复习中", "已掌握"],
    masteryIndex: 0,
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
    const subject = this.data.subjectIndex
      ? this.data.subjects[this.data.subjectIndex]
      : "";
    const mastery = this.data.masteryIndex
      ? String(this.data.masteryIndex - 1)
      : "";
    const query = `search=${encodeURIComponent(this.data.search)}&subject=${encodeURIComponent(subject)}&mastery=${mastery}`;
    try {
      const [stats, result] = await Promise.all([
        request("/v1/stats"),
        request(`/v1/questions?${query}`),
      ]);
      this.setData({
        stats,
        items: result.items.map(decorateQuestion),
        loading: false,
      });
    } catch (error) {
      this.setData({ loading: false });
      showError(error);
    }
  },
  onSearchInput(event) {
    this.setData({ search: event.detail.value });
  },
  onSearch() {
    this.loadData();
  },
  clearSearch() {
    this.setData({ search: "" });
    this.loadData();
  },
  onSubjectChange(event) {
    this.setData({ subjectIndex: Number(event.detail.value) });
    this.loadData();
  },
  onMasteryChange(event) {
    this.setData({ masteryIndex: Number(event.detail.value) });
    this.loadData();
  },
  goAdd() {
    wx.navigateTo({ url: "/pages/add/add" });
  },
  goDetail(event) {
    wx.navigateTo({
      url: `/pages/detail/detail?id=${event.currentTarget.dataset.id}`,
    });
  },
  goReview() {
    wx.switchTab({ url: "/pages/review/review" });
  },
});
