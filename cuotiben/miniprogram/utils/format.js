const masteryNames = ["待巩固", "复习中", "已掌握"];

function formatDate(value, withTime = false) {
  if (!value) return "未安排";
  const date = new Date(value);
  const pad = (number) => String(number).padStart(2, "0");
  const text = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return withTime
    ? `${text} ${pad(date.getHours())}:${pad(date.getMinutes())}`
    : text;
}

function decorateQuestion(question) {
  return {
    ...question,
    summary:
      question.questionText.length > 90
        ? `${question.questionText.slice(0, 90)}…`
        : question.questionText,
    difficultyStars: "★★★★★".slice(0, question.difficulty),
    masteryText: masteryNames[question.mastery] || masteryNames[0],
    createdText: formatDate(question.createdAt),
    reviewText: formatDate(question.nextReviewAt),
  };
}

function showError(error) {
  wx.showToast({
    title: error.message || "操作失败",
    icon: "none",
    duration: 3000,
  });
}

module.exports = {
  decorateQuestion,
  formatDate,
  showError,
  subjects: [
    "语文",
    "数学",
    "英语",
    "物理",
    "化学",
    "生物",
    "历史",
    "地理",
    "政治",
    "其他",
  ],
};
