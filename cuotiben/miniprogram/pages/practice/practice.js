const { request, showError } = require("../../utils/api");

Page({
  data: {
    practice: null,
    userAnswer: "",
    result: null,
    loading: true,
    submitting: false,
  },
  onLoad(options) {
    this.questionId = options.id;
    this.generate();
  },
  async generate() {
    this.setData({
      loading: true,
      practice: null,
      result: null,
      userAnswer: "",
    });
    try {
      const practice = await request(
        `/v1/questions/${this.questionId}/practice`,
        { method: "POST" },
      );
      this.setData({ practice, loading: false });
    } catch (error) {
      this.setData({ loading: false });
      showError(error);
    }
  },
  onAnswerInput(event) {
    this.setData({ userAnswer: event.detail.value });
  },
  async submit() {
    if (!this.data.userAnswer.trim())
      return showError(new Error("请先写下你的答案"));
    this.setData({ submitting: true });
    wx.showLoading({ title: "AI 正在判题", mask: true });
    try {
      const result = await request(
        `/v1/practice/${this.data.practice.id}/submit`,
        {
          method: "POST",
          data: { userAnswer: this.data.userAnswer },
        },
      );
      this.setData({ result, practice: result.record });
      wx.pageScrollTo({ selector: "#practice-result", duration: 300 });
    } catch (error) {
      showError(error);
    } finally {
      wx.hideLoading();
      this.setData({ submitting: false });
    }
  },
  backToDetail() {
    wx.navigateBack();
  },
});
