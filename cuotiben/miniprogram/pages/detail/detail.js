const { downloadImage, request, showError } = require("../../utils/api");
const { decorateQuestion, formatDate } = require("../../utils/format");

Page({
  data: {
    question: null,
    records: [],
    imagePath: "",
    loading: true,
    showAnswer: true,
    editing: false,
    saving: false,
  },
  onLoad(options) {
    this.questionId = options.id;
  },
  onShow() {
    if (this.questionId) this.loadData();
  },
  async loadData() {
    this.setData({ loading: true, editing: false });
    try {
      const [question, records] = await Promise.all([
        request(`/v1/questions/${this.questionId}`),
        request(`/v1/questions/${this.questionId}/records`),
      ]);
      this.setData({
        question: decorateQuestion(question),
        records: records.items.map((record) => ({
          ...record,
          date: formatDate(record.createdAt, true),
        })),
        loading: false,
        imagePath: "",
      });
      if (question.hasImage) this.loadImage();
    } catch (error) {
      this.setData({ loading: false });
      showError(error);
    }
  },
  async loadImage() {
    try {
      const imagePath = await downloadImage(this.questionId);
      this.setData({ imagePath });
    } catch (error) {
      showError(error);
    }
  },
  previewImage() {
    if (this.data.imagePath) wx.previewImage({ urls: [this.data.imagePath] });
  },
  toggleAnswer() {
    this.setData({ showAnswer: !this.data.showAnswer });
  },
  startEdit() {
    this.setData({ editing: true, showAnswer: true });
  },
  cancelEdit() {
    this.setData({ editing: false });
    this.loadData();
  },
  onEditInput(event) {
    this.setData({
      [`question.${event.currentTarget.dataset.field}`]: event.detail.value,
    });
  },
  async saveEdit() {
    if (!this.data.question.questionText.trim())
      return showError(new Error("题目不能为空"));
    this.setData({ saving: true });
    try {
      const question = await request(`/v1/questions/${this.questionId}`, {
        method: "PATCH",
        data: {
          questionText: this.data.question.questionText,
          answerText: this.data.question.answerText,
          analysis: this.data.question.analysis,
          wrongAnswer: this.data.question.wrongAnswer,
          notes: this.data.question.notes,
        },
      });
      this.setData({ question: decorateQuestion(question), editing: false });
      wx.showToast({ title: "已保存", icon: "success" });
    } catch (error) {
      showError(error);
    } finally {
      this.setData({ saving: false });
    }
  },
  goPractice() {
    wx.navigateTo({ url: `/pages/practice/practice?id=${this.questionId}` });
  },
  deleteQuestion() {
    wx.showModal({
      title: "删除这道错题？",
      content: "原图和练习记录也会一并删除，此操作无法恢复。",
      confirmText: "删除",
      confirmColor: "#b5443c",
      success: async (result) => {
        if (!result.confirm) return;
        try {
          await request(`/v1/questions/${this.questionId}`, {
            method: "DELETE",
          });
          wx.showToast({ title: "已删除", icon: "success" });
          setTimeout(() => wx.navigateBack(), 500);
        } catch (error) {
          showError(error);
        }
      },
    });
  },
});
