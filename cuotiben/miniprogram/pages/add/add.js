const { request, showError } = require("../../utils/api");
const { subjects } = require("../../utils/format");

Page({
  data: {
    subjects,
    subjectIndex: 1,
    grade: "",
    questionText: "",
    wrongAnswer: "",
    source: "",
    notes: "",
    imagePath: "",
    analysis: null,
    knowledgeText: "",
    analyzing: false,
    saving: false,
  },
  onLoad() {
    this.image = null;
  },
  onInput(event) {
    this.setData({ [event.currentTarget.dataset.field]: event.detail.value });
    if (
      ["questionText", "wrongAnswer"].includes(
        event.currentTarget.dataset.field,
      )
    ) {
      this.setData({ analysis: null });
    }
  },
  onSubjectChange(event) {
    this.setData({ subjectIndex: Number(event.detail.value), analysis: null });
  },
  async chooseImage(event) {
    try {
      const sourceType = event.currentTarget.dataset.source;
      const result = await wx.chooseMedia({
        count: 1,
        mediaType: ["image"],
        sourceType: [sourceType],
        sizeType: ["compressed"],
      });
      let path = result.tempFiles[0].tempFilePath;
      if (result.tempFiles[0].size > 2 * 1024 * 1024) {
        try {
          const compressed = await wx.compressImage({ src: path, quality: 70 });
          path = compressed.tempFilePath;
        } catch (_) {}
      }
      const data = await new Promise((resolve, reject) => {
        wx.getFileSystemManager().readFile({
          filePath: path,
          encoding: "base64",
          success: (file) => resolve(file.data),
          fail: reject,
        });
      });
      if (data.length > 11_200_000) {
        throw new Error("图片过大，请裁剪后重试");
      }
      const mime = /png$/i.test(path)
        ? "image/png"
        : /webp$/i.test(path)
          ? "image/webp"
          : "image/jpeg";
      this.image = { data, mime };
      this.setData({ imagePath: path, analysis: null });
    } catch (error) {
      if (error.errMsg?.includes("cancel")) return;
      showError(error.message ? error : new Error("图片读取失败，请重试"));
    }
  },
  removeImage() {
    this.image = null;
    this.setData({ imagePath: "", analysis: null });
  },
  previewImage() {
    if (this.data.imagePath) wx.previewImage({ urls: [this.data.imagePath] });
  },
  async analyze() {
    if (this.data.analyzing) return;
    if (!this.data.questionText.trim() && !this.image) {
      return showError(new Error("请拍摄题目或输入题目文字"));
    }
    this.setData({ analyzing: true });
    wx.showLoading({ title: "AI 正在识题", mask: true });
    try {
      const analysis = await request("/v1/questions/analyze", {
        method: "POST",
        data: {
          questionText: this.data.questionText,
          wrongAnswer: this.data.wrongAnswer,
          grade: this.data.grade,
          subject: this.data.subjects[this.data.subjectIndex],
          image: this.image,
        },
      });
      this.setData({
        analysis,
        knowledgeText: analysis.knowledgePoints.join("、"),
      });
      wx.pageScrollTo({ selector: "#analysis-result", duration: 300 });
    } catch (error) {
      showError(error);
    } finally {
      wx.hideLoading();
      this.setData({ analyzing: false });
    }
  },
  onAnalysisInput(event) {
    const key = event.currentTarget.dataset.key;
    this.setData({ [`analysis.${key}`]: event.detail.value });
  },
  onKnowledgeInput(event) {
    this.setData({ knowledgeText: event.detail.value });
  },
  changeDifficulty(event) {
    const delta = Number(event.currentTarget.dataset.delta);
    const difficulty = Math.min(
      5,
      Math.max(1, this.data.analysis.difficulty + delta),
    );
    this.setData({ "analysis.difficulty": difficulty });
  },
  async save(event) {
    if (this.data.saving) return;
    const direct = event.currentTarget.dataset.direct === true;
    const analysis = direct ? null : this.data.analysis;
    const questionText = analysis
      ? analysis.questionText
      : this.data.questionText;
    if (!questionText.trim()) return showError(new Error("题目内容不能为空"));
    this.setData({ saving: true });
    wx.showLoading({ title: "正在保存", mask: true });
    try {
      const question = await request("/v1/questions", {
        method: "POST",
        data: {
          subject: this.data.subjects[this.data.subjectIndex],
          grade: this.data.grade,
          questionText,
          wrongAnswer: this.data.wrongAnswer,
          answerText: analysis?.answerText || "",
          analysis: analysis?.analysis || "",
          mistakeAnalysis: analysis?.mistakeAnalysis || "",
          knowledgePoints: analysis
            ? this.data.knowledgeText
                .split(/[,，、\n]/)
                .map((item) => item.trim())
                .filter(Boolean)
            : [],
          difficulty: analysis?.difficulty || 3,
          source: this.data.source,
          notes: this.data.notes,
          image: this.image,
        },
      });
      wx.redirectTo({ url: `/pages/detail/detail?id=${question.id}` });
    } catch (error) {
      showError(error);
    } finally {
      wx.hideLoading();
      this.setData({ saving: false });
    }
  },
});
