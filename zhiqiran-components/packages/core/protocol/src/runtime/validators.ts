import { z } from "zod";

import {
  BASIC_CANVAS_COMMAND_TYPES,
  FORMULA_COMMAND_TYPES,
  FUNCTION_ALGEBRA_COMMAND_TYPES,
  GEOMETRY_COMMAND_TYPES,
  QUESTION_COMMAND_TYPES,
  TEACHING_ASSIST_COMMAND_TYPES,
} from "../constants/command-types";
import {
  BASIC_CANVAS_COMPONENT_TYPES,
  FORMULA_COMPONENT_TYPES,
  FUNCTION_ALGEBRA_COMPONENT_TYPES,
  GEOMETRY_COMPONENT_TYPES,
  QUESTION_COMPONENT_TYPES,
  TEACHING_ASSIST_COMPONENT_TYPES,
} from "../constants/component-types";
import type { TeachingCommandEnvelope } from "../types/public-types";

const teachingComponentTypeSchema = z.enum([
  ...Object.values(BASIC_CANVAS_COMPONENT_TYPES),
  ...Object.values(FUNCTION_ALGEBRA_COMPONENT_TYPES),
  ...Object.values(GEOMETRY_COMPONENT_TYPES),
  ...Object.values(FORMULA_COMPONENT_TYPES),
  ...Object.values(TEACHING_ASSIST_COMPONENT_TYPES),
  ...Object.values(QUESTION_COMPONENT_TYPES),
] as [string, ...string[]]);

const teachingCommandTypeSchema = z.enum([
  ...Object.values(BASIC_CANVAS_COMMAND_TYPES),
  ...Object.values(FUNCTION_ALGEBRA_COMMAND_TYPES),
  ...Object.values(GEOMETRY_COMMAND_TYPES),
  ...Object.values(FORMULA_COMMAND_TYPES),
  ...Object.values(TEACHING_ASSIST_COMMAND_TYPES),
  ...Object.values(QUESTION_COMMAND_TYPES),
] as [string, ...string[]]);

/**
 * 教学命令 runtime validator。
 */
export const teachingCommandEnvelopeSchema = z.object({
  commandId: z.string().min(1),
  targetComponentId: z.string().min(1),
  targetElementId: z.string().min(1).optional(),
  componentType: teachingComponentTypeSchema,
  type: teachingCommandTypeSchema,
  params: z.record(z.unknown()),
  idempotencyKey: z.string().min(1),
  ttlMs: z.number().int().positive().optional(),
  schemaVersion: z.string().min(1).optional(),
});

/**
 * 解析并校验远端教学命令。
 */
export function parseTeachingCommandEnvelope(input: unknown): TeachingCommandEnvelope {
  return teachingCommandEnvelopeSchema.parse(input) as TeachingCommandEnvelope;
}

/**
 * 判断输入是否为合法的教学命令。
 */
export function isTeachingCommandEnvelope(input: unknown): input is TeachingCommandEnvelope {
  return teachingCommandEnvelopeSchema.safeParse(input).success;
}
