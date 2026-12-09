import { query, withTransaction } from "./db.js";
import { HttpError, requiredString } from "./http.js";
import { generatePractice, gradePractice } from "./qwen.js";
import { getQuestion, serializeQuestion } from "./questions.js";

const serializeRecord = (row) => ({
  id: row.id,
  questionId: row.question_id,
  kind: row.kind,
  questionText: row.question_text,
  answerText: row.completed_at ? row.answer_text : "",
  analysis: row.completed_at ? row.analysis : "",
  userAnswer: row.user_answer,
  isCorrect: row.is_correct,
  feedback: row.feedback,
  createdAt: row.created_at,
  completedAt: row.completed_at,
});

export async function createPractice(userId, questionId) {
  const question = await getQuestion(userId, questionId);
  const practice = await generatePractice(userId, question);
  if (!practice.questionText || !practice.answerText) {
    throw new HttpError(
      502,
      "AI_INVALID_RESPONSE",
      "AI 未生成完整变式题，请重试",
    );
  }
  const result = await query(
    `INSERT INTO practice_records (
       question_id, user_id, kind, question_text, answer_text, analysis
     ) VALUES ($1, $2, 'practice', $3, $4, $5)
     RETURNING *`,
    [
      questionId,
      userId,
      practice.questionText,
      practice.answerText,
      practice.analysis,
    ],
  );
  return serializeRecord(result.rows[0]);
}

async function getPractice(userId, practiceId) {
  const result = await query(
    "SELECT * FROM practice_records WHERE id = $1 AND user_id = $2",
    [practiceId, userId],
  );
  if (!result.rows[0]) {
    throw new HttpError(404, "PRACTICE_NOT_FOUND", "练习记录不存在");
  }
  return result.rows[0];
}

export async function submitPractice(userId, practiceId, body) {
  const userAnswer = requiredString(body.userAnswer, "作答内容", 10_000);
  const practice = await getPractice(userId, practiceId);
  if (practice.completed_at) {
    throw new HttpError(409, "PRACTICE_COMPLETED", "这道练习已经提交过");
  }
  const question = await getQuestion(userId, practice.question_id);
  const grade = await gradePractice(userId, question, practice, userAnswer);

  return withTransaction(async (client) => {
    const locked = await client.query(
      `SELECT p.*, q.mastery, q.review_count
       FROM practice_records p JOIN questions q ON q.id = p.question_id
       WHERE p.id = $1 AND p.user_id = $2 AND q.user_id = $2
       FOR UPDATE OF p, q`,
      [practiceId, userId],
    );
    const current = locked.rows[0];
    if (!current || current.completed_at) {
      throw new HttpError(409, "PRACTICE_COMPLETED", "这道练习已经提交过");
    }
    const reviewCount = grade.isCorrect ? current.review_count + 1 : 0;
    const mastery = grade.isCorrect ? Math.min(2, current.mastery + 1) : 0;
    const intervalDays = grade.isCorrect
      ? [1, 2, 4, 7, 15, 30][Math.min(reviewCount - 1, 5)]
      : 0;
    const updatedRecord = await client.query(
      `UPDATE practice_records SET
         user_answer = $3, is_correct = $4, feedback = $5, completed_at = NOW()
       WHERE id = $1 AND user_id = $2 RETURNING *`,
      [practiceId, userId, userAnswer, grade.isCorrect, grade.feedback],
    );
    const updatedQuestion = await client.query(
      `UPDATE questions SET mastery = $3, review_count = $4,
         next_review_at = NOW() + ($5 || ' days')::interval, updated_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING id, subject, grade, question_text, wrong_answer, answer_text, analysis,
         mistake_analysis, knowledge_points, difficulty, notes, source, mastery,
         next_review_at, review_count, created_at, updated_at,
         (original_image IS NOT NULL) AS has_image`,
      [
        practice.question_id,
        userId,
        mastery,
        reviewCount,
        String(intervalDays),
      ],
    );
    return {
      record: serializeRecord(updatedRecord.rows[0]),
      question: serializeQuestion(updatedQuestion.rows[0]),
    };
  });
}

export async function listPracticeRecords(userId, questionId) {
  await getQuestion(userId, questionId);
  const result = await query(
    `SELECT * FROM practice_records
     WHERE question_id = $1 AND user_id = $2 AND completed_at IS NOT NULL
     ORDER BY created_at DESC LIMIT 20`,
    [questionId, userId],
  );
  return result.rows.map(serializeRecord);
}
