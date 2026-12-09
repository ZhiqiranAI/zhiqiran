import { config } from "./config.js";
import { query } from "./db.js";
import { HttpError } from "./http.js";

const asText = (value, fallback = "", maxLength = 30_000) =>
  typeof value === "string" && value.trim()
    ? value.trim().slice(0, maxLength)
    : fallback;

function parseJson(content) {
  if (typeof content !== "string") {
    throw new HttpError(502, "AI_INVALID_RESPONSE", "AI 返回内容为空，请重试");
  }
  const cleaned = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    const parsed = JSON.parse(cleaned);
    if (
      Array.isArray(parsed) &&
      parsed.length === 1 &&
      parsed[0] &&
      typeof parsed[0] === "object" &&
      !Array.isArray(parsed[0])
    ) {
      return parsed[0];
    }
    return parsed;
  } catch {
    throw new HttpError(
      502,
      "AI_INVALID_RESPONSE",
      "AI 返回格式不正确，请重试",
    );
  }
}

async function callQwen(userId, kind, messages, maxTokens = 5000) {
  if (!config.dashscopeApiKey) {
    throw new HttpError(503, "AI_NOT_CONFIGURED", "服务端尚未配置百炼 API Key");
  }
  if (config.aiDailyLimit > 0) {
    const usage = await query(
      `SELECT COUNT(*)::int AS count FROM ai_usage
       WHERE user_id = $1 AND created_at >= CURRENT_DATE`,
      [userId],
    );
    if (usage.rows[0].count >= config.aiDailyLimit) {
      throw new HttpError(429, "AI_DAILY_LIMIT", "今日 AI 使用次数已达上限");
    }
  }

  let response;
  try {
    response = await fetch(`${config.dashscopeBaseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.dashscopeApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.qwenModel,
        messages,
        response_format: { type: "json_object" },
        enable_thinking: false,
        temperature: 0.2,
        max_tokens: maxTokens,
        stream: false,
      }),
      signal: AbortSignal.timeout(config.aiTimeoutMs),
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw new HttpError(504, "AI_TIMEOUT", "AI 处理超时，请稍后重试");
    }
    throw new HttpError(502, "AI_UNAVAILABLE", "暂时无法连接百炼服务");
  }

  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    console.error(
      "DashScope request failed:",
      response.status,
      result?.error?.code || "unknown",
    );
    throw new HttpError(502, "AI_REQUEST_FAILED", "百炼处理失败，请稍后重试");
  }

  await query(
    `INSERT INTO ai_usage (user_id, kind, model, input_tokens, output_tokens)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      userId,
      kind,
      config.qwenModel,
      result.usage?.prompt_tokens || 0,
      result.usage?.completion_tokens || 0,
    ],
  );
  return parseJson(result.choices?.[0]?.message?.content);
}

export async function analyzeQuestion(userId, input, image) {
  const context = [
    input.grade ? `年级：${input.grade}` : "",
    input.subject ? `学科：${input.subject}` : "",
    input.questionText ? `题目文字：\n${input.questionText}` : "",
    input.wrongAnswer ? `学生的错误答案：\n${input.wrongAnswer}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  const content = [{ type: "text", text: context || "请识别图片中的题目。" }];
  if (image) {
    content.push({
      type: "image_url",
      image_url: {
        url: `data:${image.mime};base64,${image.data}`,
        detail: "high",
      },
    });
  }

  const result = await callQwen(userId, "analyze", [
    {
      role: "system",
      content:
        "你是一位严谨的中小学教师。识别题目并给出适合学生年级的解答。只输出一个 JSON 对象，不要返回 JSON 数组。字段为 questionText（完整题干）、answerText（答案）、analysis（清晰的分步解析）、mistakeAnalysis（结合错误答案分析错因，无错误答案时给出常见错因）、knowledgePoints（1至6个简短知识点的字符串数组）、difficulty（1至5的整数）。保留题目中的数学符号，不要添加字段说明。",
    },
    { role: "user", content },
  ]);
  const analysis = {
    questionText: asText(result.questionText, input.questionText),
    answerText: asText(result.answerText),
    analysis: asText(result.analysis),
    mistakeAnalysis: asText(result.mistakeAnalysis),
    knowledgePoints: Array.isArray(result.knowledgePoints)
      ? result.knowledgePoints
          .filter((item) => typeof item === "string" && item.trim())
          .slice(0, 6)
          .map((item) => item.trim().slice(0, 40))
      : [],
    difficulty: Math.min(
      5,
      Math.max(1, Number.parseInt(result.difficulty, 10) || 3),
    ),
  };
  if (!analysis.questionText || !analysis.answerText || !analysis.analysis) {
    throw new HttpError(
      502,
      "AI_INCOMPLETE_RESPONSE",
      "AI 未能完整识别题目，请重试或补充题目文字",
    );
  }
  return analysis;
}

export async function generatePractice(userId, question) {
  const result = await callQwen(userId, "practice", [
    {
      role: "system",
      content:
        "你是一位中小学命题教师。根据原题生成一道考查相同知识点、难度接近但情境和数字不同的变式题。只输出 JSON 对象，字段为 questionText、answerText、analysis。不要重复原题，不要在题干泄露答案。",
    },
    {
      role: "user",
      content: `学科：${question.subject}\n年级：${question.grade || "未设置"}\n知识点：${question.knowledge_points.join("、")}\n原题：${question.question_text}\n原题答案：${question.answer_text}\n原题解析：${question.analysis}`,
    },
  ]);
  return {
    questionText: asText(result.questionText),
    answerText: asText(result.answerText),
    analysis: asText(result.analysis),
  };
}

export async function gradePractice(userId, question, practice, userAnswer) {
  const result = await callQwen(
    userId,
    "grade",
    [
      {
        role: "system",
        content:
          "你是一位耐心的教师。判断学生答案是否正确，允许等价表达和合理的不同解法；不要仅凭最终数值忽略必要的解题要求。只输出 JSON 对象，字段为 isCorrect（布尔值）和 feedback（简短指出优点、错误及改进建议）。",
      },
      {
        role: "user",
        content: `学科：${question.subject}\n变式题：${practice.question_text}\n参考答案：${practice.answer_text}\n参考解析：${practice.analysis}\n学生答案：${userAnswer}`,
      },
    ],
    2500,
  );
  return {
    isCorrect: result.isCorrect === true,
    feedback: asText(result.feedback, "已完成判题，请对照解析复习。", 5000),
  };
}
