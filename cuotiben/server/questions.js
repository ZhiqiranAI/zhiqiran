import { query, withTransaction } from "./db.js";
import { HttpError, optionalString, requiredString } from "./http.js";

const fields = `
  id, subject, grade, question_text, wrong_answer, answer_text, analysis,
  mistake_analysis, knowledge_points, difficulty, notes, source, mastery,
  next_review_at, review_count, created_at, updated_at,
  (original_image IS NOT NULL) AS has_image
`;

export function serializeQuestion(row) {
  return {
    id: row.id,
    subject: row.subject,
    grade: row.grade,
    questionText: row.question_text,
    wrongAnswer: row.wrong_answer,
    answerText: row.answer_text,
    analysis: row.analysis,
    mistakeAnalysis: row.mistake_analysis,
    knowledgePoints: row.knowledge_points,
    difficulty: row.difficulty,
    notes: row.notes,
    source: row.source,
    mastery: row.mastery,
    nextReviewAt: row.next_review_at,
    reviewCount: row.review_count,
    hasImage: row.has_image,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function parseImage(image) {
  if (!image) return null;
  const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
  if (
    typeof image !== "object" ||
    !allowedTypes.has(image.mime) ||
    typeof image.data !== "string"
  ) {
    throw new HttpError(400, "INVALID_IMAGE", "仅支持 JPG、PNG 或 WebP 图片");
  }
  const data = image.data.replace(/\s/g, "");
  if (
    !data ||
    data.length > 11_200_000 ||
    !/^[A-Za-z0-9+/]*={0,2}$/.test(data)
  ) {
    throw new HttpError(400, "INVALID_IMAGE", "图片编码不正确或图片过大");
  }
  const bytes = Buffer.from(data, "base64");
  if (bytes.length > 8 * 1024 * 1024) {
    throw new HttpError(413, "IMAGE_TOO_LARGE", "图片不能超过 8 MB");
  }
  if (bytes.toString("base64").replace(/=+$/, "") !== data.replace(/=+$/, "")) {
    throw new HttpError(400, "INVALID_IMAGE", "图片编码不正确");
  }
  return { data, mime: image.mime, bytes };
}

export async function listQuestions(userId, searchParameters) {
  const conditions = ["user_id = $1"];
  const values = [userId];
  const search = (searchParameters.get("search") || "").trim().slice(0, 100);
  const subject = (searchParameters.get("subject") || "").trim().slice(0, 20);
  const mastery = searchParameters.get("mastery");
  if (search) {
    values.push(`%${search}%`);
    conditions.push(
      `(question_text ILIKE $${values.length} OR array_to_string(knowledge_points, ' ') ILIKE $${values.length})`,
    );
  }
  if (subject) {
    values.push(subject);
    conditions.push(`subject = $${values.length}`);
  }
  if (["0", "1", "2"].includes(mastery)) {
    values.push(Number(mastery));
    conditions.push(`mastery = $${values.length}`);
  }
  const page = Math.max(
    1,
    Number.parseInt(searchParameters.get("page"), 10) || 1,
  );
  const pageSize = Math.min(
    50,
    Math.max(1, Number.parseInt(searchParameters.get("pageSize"), 10) || 20),
  );
  values.push(pageSize, (page - 1) * pageSize);
  const result = await query(
    `SELECT ${fields} FROM questions
     WHERE ${conditions.join(" AND ")}
     ORDER BY created_at DESC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values,
  );
  return { items: result.rows.map(serializeQuestion), page, pageSize };
}

export async function getQuestion(userId, id) {
  const result = await query(
    `SELECT ${fields} FROM questions WHERE id = $1 AND user_id = $2`,
    [id, userId],
  );
  if (!result.rows[0]) {
    throw new HttpError(404, "QUESTION_NOT_FOUND", "错题不存在或已删除");
  }
  return result.rows[0];
}

export function validateQuestionInput(body) {
  const difficulty = Number.parseInt(body.difficulty, 10) || 3;
  const knowledgePoints = Array.isArray(body.knowledgePoints)
    ? body.knowledgePoints
        .filter((item) => typeof item === "string" && item.trim())
        .slice(0, 10)
        .map((item) => item.trim().slice(0, 40))
    : [];
  return {
    subject: optionalString(body.subject, "学科", 20) || "其他",
    grade: optionalString(body.grade, "年级", 30),
    questionText: requiredString(body.questionText, "题目", 30_000),
    wrongAnswer: optionalString(body.wrongAnswer, "错误答案", 10_000),
    answerText: optionalString(body.answerText, "答案", 30_000),
    analysis: optionalString(body.analysis, "解析", 30_000),
    mistakeAnalysis: optionalString(body.mistakeAnalysis, "错因分析", 10_000),
    knowledgePoints,
    difficulty: Math.min(5, Math.max(1, difficulty)),
    notes: optionalString(body.notes, "笔记", 10_000),
    source: optionalString(body.source, "来源", 100),
  };
}

export async function createQuestion(userId, body, image) {
  const input = validateQuestionInput(body);
  const result = await query(
    `INSERT INTO questions (
       user_id, subject, grade, question_text, wrong_answer, answer_text, analysis,
       mistake_analysis, knowledge_points, difficulty, notes, source, original_image, image_mime
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
     RETURNING ${fields}`,
    [
      userId,
      input.subject,
      input.grade,
      input.questionText,
      input.wrongAnswer,
      input.answerText,
      input.analysis,
      input.mistakeAnalysis,
      input.knowledgePoints,
      input.difficulty,
      input.notes,
      input.source,
      image?.bytes || null,
      image?.mime || null,
    ],
  );
  return serializeQuestion(result.rows[0]);
}

export async function updateQuestion(userId, id, body) {
  const current = await getQuestion(userId, id);
  const input = validateQuestionInput({
    ...serializeQuestion(current),
    ...body,
  });
  const mastery =
    body.mastery === undefined
      ? current.mastery
      : Math.min(2, Math.max(0, Number.parseInt(body.mastery, 10) || 0));
  const result = await query(
    `UPDATE questions SET
       subject = $3, grade = $4, question_text = $5, wrong_answer = $6,
       answer_text = $7, analysis = $8, mistake_analysis = $9,
       knowledge_points = $10, difficulty = $11, notes = $12, source = $13,
       mastery = $14, updated_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING ${fields}`,
    [
      id,
      userId,
      input.subject,
      input.grade,
      input.questionText,
      input.wrongAnswer,
      input.answerText,
      input.analysis,
      input.mistakeAnalysis,
      input.knowledgePoints,
      input.difficulty,
      input.notes,
      input.source,
      mastery,
    ],
  );
  return serializeQuestion(result.rows[0]);
}

export async function deleteQuestion(userId, id) {
  const result = await query(
    "DELETE FROM questions WHERE id = $1 AND user_id = $2",
    [id, userId],
  );
  if (!result.rowCount) {
    throw new HttpError(404, "QUESTION_NOT_FOUND", "错题不存在或已删除");
  }
}

export async function getStats(userId) {
  const result = await query(
    `SELECT
       COUNT(*)::int AS total,
       COUNT(*) FILTER (WHERE mastery = 0)::int AS new_count,
       COUNT(*) FILTER (WHERE mastery = 1)::int AS learning_count,
       COUNT(*) FILTER (WHERE mastery = 2)::int AS mastered_count,
       COUNT(*) FILTER (WHERE mastery < 2 AND next_review_at <= NOW())::int AS due_count,
       (SELECT COUNT(*)::int FROM practice_records
        WHERE user_id = $1 AND completed_at >= CURRENT_DATE) AS practiced_today
     FROM questions WHERE user_id = $1`,
    [userId],
  );
  const row = result.rows[0];
  return {
    total: row.total,
    newCount: row.new_count,
    learningCount: row.learning_count,
    masteredCount: row.mastered_count,
    dueCount: row.due_count,
    practicedToday: row.practiced_today,
  };
}

export async function listDueQuestions(userId) {
  const result = await query(
    `SELECT ${fields} FROM questions
     WHERE user_id = $1 AND mastery < 2 AND next_review_at <= NOW()
     ORDER BY next_review_at, created_at
     LIMIT 100`,
    [userId],
  );
  return result.rows.map(serializeQuestion);
}

export async function recordReview(userId, questionId, remembered) {
  return withTransaction(async (client) => {
    const result = await client.query(
      "SELECT * FROM questions WHERE id = $1 AND user_id = $2 FOR UPDATE",
      [questionId, userId],
    );
    const question = result.rows[0];
    if (!question)
      throw new HttpError(404, "QUESTION_NOT_FOUND", "错题不存在或已删除");
    const reviewCount = remembered ? question.review_count + 1 : 0;
    const mastery = remembered ? Math.min(2, question.mastery + 1) : 0;
    const intervalDays = remembered
      ? [1, 2, 4, 7, 15, 30][Math.min(reviewCount - 1, 5)]
      : 0;
    const updated = await client.query(
      `UPDATE questions SET mastery = $3, review_count = $4,
         next_review_at = NOW() + ($5 || ' days')::interval, updated_at = NOW()
       WHERE id = $1 AND user_id = $2 RETURNING ${fields}`,
      [questionId, userId, mastery, reviewCount, String(intervalDays)],
    );
    await client.query(
      `INSERT INTO practice_records (
         question_id, user_id, kind, question_text, answer_text, analysis,
         is_correct, feedback, completed_at
       ) VALUES ($1, $2, 'review', $3, $4, $5, $6, $7, NOW())`,
      [
        questionId,
        userId,
        question.question_text,
        question.answer_text,
        question.analysis,
        remembered,
        remembered ? "复习时能够回忆" : "复习时仍不熟练",
      ],
    );
    return serializeQuestion(updated.rows[0]);
  });
}

export async function getQuestionImage(userId, questionId) {
  const result = await query(
    "SELECT original_image, image_mime FROM questions WHERE id = $1 AND user_id = $2",
    [questionId, userId],
  );
  if (!result.rows[0]?.original_image) {
    throw new HttpError(404, "IMAGE_NOT_FOUND", "题目原图不存在");
  }
  return result.rows[0];
}
