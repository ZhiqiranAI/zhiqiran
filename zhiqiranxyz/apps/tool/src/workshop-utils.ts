import { codePoints } from "../../../packages/prompt-optimizer-adapter/src/input-policy";
export function textChange(before: string, after: string) {
  const a = [...before],
    b = [...after];
  let start = 0,
    end = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  while (
    end < a.length - start &&
    end < b.length - start &&
    a[a.length - 1 - end] === b[b.length - 1 - end]
  )
    end++;
  return {
    prefix: a.slice(0, start).join(""),
    removed: a.slice(start, a.length - end).join(""),
    added: b.slice(start, b.length - end).join(""),
    suffix: end ? a.slice(a.length - end).join("") : "",
    changed: before !== after,
    beforeCount: codePoints(before),
    afterCount: codePoints(after),
  };
}
export const workshopError = (code: string) =>
  ({
    INVALID_COMPARISON_INPUT:
      "请检查测试输入、变量和来源运行。测试输入须显式填写或留空。",
    COMPARISON_CASE_REQUIRED: "助手指令模式需要非空测试输入。",
    EMPTY_EXPANDED_PROMPT: "变量展开后的被测提示词不能为空。",
    COMPARISON_PROFILE_NOT_CONFIGURED: "当前固定模型配置尚未开放同条件试跑。",
    MODEL_CONTEXT_LIMIT:
      "展开后的完整消息与输出预留超过模型上下文限制，请缩短正文、变量值或迭代要求。",
    MODEL_CONTEXT_NOT_CONFIGURED: "模型上下文尚未配置，请联系管理员。",
    INVALID_PROMPT_INPUT: "输入不符合文本长度或格式要求，请检查后重试。",
    INVALID_VARIABLES: "变量格式或合计长度不符合要求。",
    MISSING_VARIABLE_VALUE: "请补齐变量值。",
    INVALID_VARIABLE: "变量占位符格式无效。",
    DAILY_BUDGET: "今日执行预算不足。输入已保留，请稍后或联系管理员。",
    SUCCESS_QUOTA: "今日成功次数已达上限。输入已保留，请次日或联系管理员。",
    TOOL_OPERATION_NOT_AVAILABLE: "当前工具尚未开放执行。",
    ENGINE_DISPATCH_PAUSED: "执行暂时暂停，请保留输入，稍后查询。",
  })[code] ?? "请求未完成。输入已保留，请核对状态后重试。";
