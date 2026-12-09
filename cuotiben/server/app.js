import { authenticate, loginForDevelopment, loginWithWechat } from "./auth.js";
import { config } from "./config.js";
import { query } from "./db.js";
import {
  HttpError,
  optionalString,
  readJson,
  sendData,
  sendJson,
  uuid,
} from "./http.js";
import {
  createQuestion,
  deleteQuestion,
  getQuestion,
  getQuestionImage,
  getStats,
  listDueQuestions,
  listQuestions,
  parseImage,
  recordReview,
  serializeQuestion,
  updateQuestion,
} from "./questions.js";
import {
  createPractice,
  listPracticeRecords,
  submitPractice,
} from "./practice.js";
import { analyzeQuestion } from "./qwen.js";
import {
  bindManualPhoneNumber,
  bindWechatPhoneNumber,
  getCurrentUser,
} from "./users.js";

const questionPath = /^\/v1\/questions\/([0-9a-f-]+)$/i;
const questionActionPath =
  /^\/v1\/questions\/([0-9a-f-]+)\/(practice|review|image|records)$/i;
const practiceSubmitPath = /^\/v1\/practice\/([0-9a-f-]+)\/submit$/i;

export async function handleRequest(request, response) {
  try {
    const url = new URL(request.url, "http://localhost");
    const path = url.pathname;
    const method = request.method;

    if (method === "GET" && path === "/health") {
      return sendData(response, { status: "ok", model: config.qwenModel });
    }
    if (method === "GET" && path === "/ready") {
      await query("SELECT 1");
      return sendData(response, { status: "ready" });
    }
    if (method === "POST" && path === "/v1/auth/wechat") {
      const body = await readJson(request, 16_384);
      return sendData(response, await loginWithWechat(body.code));
    }
    if (method === "POST" && path === "/v1/auth/dev") {
      const body = await readJson(request, 16_384);
      return sendData(response, await loginForDevelopment(body.openid));
    }

    const user = await authenticate(request);
    const body = ["POST", "PATCH"].includes(method)
      ? await readJson(request, config.bodyLimitBytes)
      : null;

    if (method === "GET" && path === "/v1/users/me") {
      return sendData(response, await getCurrentUser(user.id));
    }
    if (method === "POST" && path === "/v1/users/me/phone") {
      return sendData(
        response,
        await bindManualPhoneNumber(user.id, body.phoneNumber),
      );
    }
    if (method === "POST" && path === "/v1/users/me/phone/wechat") {
      return sendData(
        response,
        await bindWechatPhoneNumber(user.id, body.code),
      );
    }
    if (method === "GET" && path === "/v1/stats") {
      return sendData(response, await getStats(user.id));
    }
    if (method === "GET" && path === "/v1/questions") {
      return sendData(response, await listQuestions(user.id, url.searchParams));
    }
    if (method === "POST" && path === "/v1/questions/analyze") {
      const input = {
        questionText: optionalString(body.questionText, "题目", 30_000),
        wrongAnswer: optionalString(body.wrongAnswer, "错误答案", 10_000),
        grade: optionalString(body.grade, "年级", 30),
        subject: optionalString(body.subject, "学科", 20),
      };
      const image = parseImage(body.image);
      if (!input.questionText && !image) {
        throw new HttpError(400, "EMPTY_QUESTION", "请拍摄题目或输入题目文字");
      }
      return sendData(response, await analyzeQuestion(user.id, input, image));
    }
    if (method === "POST" && path === "/v1/questions") {
      const question = await createQuestion(
        user.id,
        body,
        parseImage(body.image),
      );
      return sendJson(response, 201, { data: question });
    }
    if (method === "GET" && path === "/v1/reviews/today") {
      return sendData(response, { items: await listDueQuestions(user.id) });
    }

    const submitMatch = path.match(practiceSubmitPath);
    if (method === "POST" && submitMatch) {
      return sendData(
        response,
        await submitPractice(user.id, uuid(submitMatch[1]), body),
      );
    }

    const actionMatch = path.match(questionActionPath);
    if (actionMatch) {
      const questionId = uuid(actionMatch[1]);
      const action = actionMatch[2];
      if (method === "POST" && action === "practice") {
        return sendJson(response, 201, {
          data: await createPractice(user.id, questionId),
        });
      }
      if (method === "POST" && action === "review") {
        if (typeof body.remembered !== "boolean") {
          throw new HttpError(400, "INVALID_INPUT", "复习结果必须是布尔值");
        }
        return sendData(
          response,
          await recordReview(user.id, questionId, body.remembered),
        );
      }
      if (method === "GET" && action === "records") {
        return sendData(response, {
          items: await listPracticeRecords(user.id, questionId),
        });
      }
      if (method === "GET" && action === "image") {
        const image = await getQuestionImage(user.id, questionId);
        response.writeHead(200, {
          "Content-Type": image.image_mime,
          "Content-Length": image.original_image.length,
          "Cache-Control": "private, max-age=3600",
          "X-Content-Type-Options": "nosniff",
        });
        return response.end(image.original_image);
      }
    }

    const questionMatch = path.match(questionPath);
    if (questionMatch) {
      const questionId = uuid(questionMatch[1]);
      if (method === "GET") {
        return sendData(
          response,
          serializeQuestion(await getQuestion(user.id, questionId)),
        );
      }
      if (method === "PATCH") {
        return sendData(
          response,
          await updateQuestion(user.id, questionId, body),
        );
      }
      if (method === "DELETE") {
        await deleteQuestion(user.id, questionId);
        return sendData(response, { deleted: true });
      }
    }

    throw new HttpError(404, "NOT_FOUND", "接口不存在");
  } catch (error) {
    if (response.headersSent) {
      response.end();
      return;
    }
    if (error instanceof HttpError) {
      return sendJson(response, error.status, {
        error: { code: error.code, message: error.message },
      });
    }
    console.error("Unhandled request error:", error);
    return sendJson(response, 500, {
      error: { code: "INTERNAL_ERROR", message: "服务器处理失败，请稍后重试" },
    });
  }
}
